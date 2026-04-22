import { google, sheets_v4 } from "googleapis";
import type {
  Answers,
  Participant,
  Question,
  ResponseRow,
} from "./types";

const QUESTIONS_TAB = "Questions";
const PARTICIPANTS_TAB = "Participants";
const RESPONSES_TAB = "Responses";

const QUESTIONS_HEADER = ["id", "label", "type", "options", "required"];
const PARTICIPANTS_HEADER = ["name"];
const RESPONSES_FIXED_HEADER = ["name", "updatedAt"];

type LoadedData = {
  questions: Question[];
  participants: Participant[];
  responsesHeader: string[];
  responses: ResponseRow[];
};

// 전체 데이터 캐시 (TTL 10s) — Sheets API 분당 60회 제한 회피용
const LOAD_TTL_MS = 10_000;
let loadCache: { value: LoadedData; expires: number } | null = null;
let inflightLoad: Promise<LoadedData> | null = null;

// ensureTabs 는 프로세스 생애에서 한 번만 실행 (탭은 사라지지 않음)
let ensureTabsDone = false;
let ensureTabsInflight: Promise<void> | null = null;

let sheetsClient: sheets_v4.Sheets | null = null;

function getSheetId(): string {
  const id = process.env.GOOGLE_SHEET_ID;
  if (!id) throw new Error("GOOGLE_SHEET_ID is not set");
  return id;
}

function getSheets(): sheets_v4.Sheets {
  if (sheetsClient) return sheetsClient;
  const email = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL;
  const rawKey = process.env.GOOGLE_PRIVATE_KEY;
  if (!email || !rawKey) {
    throw new Error(
      "GOOGLE_SERVICE_ACCOUNT_EMAIL and GOOGLE_PRIVATE_KEY must be set",
    );
  }
  const key = rawKey.replace(/\\n/g, "\n");
  const auth = new google.auth.JWT({
    email,
    key,
    scopes: ["https://www.googleapis.com/auth/spreadsheets"],
  });
  sheetsClient = google.sheets({ version: "v4", auth });
  return sheetsClient;
}

async function ensureTabs(): Promise<void> {
  if (ensureTabsDone) return;
  if (ensureTabsInflight) return ensureTabsInflight;

  ensureTabsInflight = (async () => {
    const sheets = getSheets();
    const spreadsheetId = getSheetId();
    const meta = await sheets.spreadsheets.get({ spreadsheetId });
    const existing = new Set(
      (meta.data.sheets ?? [])
        .map((s) => s.properties?.title)
        .filter(Boolean) as string[],
    );
    const toCreate = [QUESTIONS_TAB, PARTICIPANTS_TAB, RESPONSES_TAB].filter(
      (t) => !existing.has(t),
    );
    if (toCreate.length > 0) {
      await sheets.spreadsheets.batchUpdate({
        spreadsheetId,
        requestBody: {
          requests: toCreate.map((title) => ({
            addSheet: { properties: { title } },
          })),
        },
      });
      for (const tab of toCreate) {
        let header: string[] = [];
        if (tab === QUESTIONS_TAB) header = QUESTIONS_HEADER;
        if (tab === PARTICIPANTS_TAB) header = PARTICIPANTS_HEADER;
        if (tab === RESPONSES_TAB) header = RESPONSES_FIXED_HEADER;
        await sheets.spreadsheets.values.update({
          spreadsheetId,
          range: `${tab}!A1`,
          valueInputOption: "RAW",
          requestBody: { values: [header] },
        });
      }
      loadCache = null;
    }
    ensureTabsDone = true;
  })();

  try {
    await ensureTabsInflight;
  } finally {
    ensureTabsInflight = null;
  }
}

function invalidateAll() {
  loadCache = null;
}

async function writeRange(range: string, values: string[][]): Promise<void> {
  const sheets = getSheets();
  const spreadsheetId = getSheetId();
  await sheets.spreadsheets.values.update({
    spreadsheetId,
    range,
    valueInputOption: "RAW",
    requestBody: { values },
  });
}

async function clearRange(range: string): Promise<void> {
  const sheets = getSheets();
  const spreadsheetId = getSheetId();
  await sheets.spreadsheets.values.clear({ spreadsheetId, range });
}

function parseQuestions(rows: string[][]): Question[] {
  return rows
    .filter((r) => (r[0] ?? "").trim().length > 0)
    .map((r) => {
      const type = (r[2] ?? "select").trim();
      const options = (r[3] ?? "")
        .split("|")
        .map((s) => s.trim())
        .filter(Boolean);
      const requiredRaw = (r[4] ?? "").toString().trim().toLowerCase();
      return {
        id: r[0].trim(),
        label: r[1] ?? "",
        type: (["select", "multi", "text"].includes(type)
          ? type
          : "select") as Question["type"],
        options,
        required:
          requiredRaw === "true" ||
          requiredRaw === "1" ||
          requiredRaw === "y",
      };
    });
}

function parseParticipants(rows: string[][]): Participant[] {
  return rows
    .map((r) => (r[0] ?? "").trim())
    .filter((n) => n.length > 0)
    .map((name) => ({ name }));
}

function parseResponses(table: string[][]): {
  header: string[];
  rows: ResponseRow[];
} {
  if (table.length === 0) return { header: [], rows: [] };
  const [header, ...body] = table;
  const nameIdx = header.indexOf("name");
  const updatedIdx = header.indexOf("updatedAt");
  if (nameIdx === -1) return { header, rows: [] };
  const rows: ResponseRow[] = body
    .filter((r) => (r[nameIdx] ?? "").trim().length > 0)
    .map((r) => {
      const answers: Answers = {};
      header.forEach((h, i) => {
        if (h === "name" || h === "updatedAt") return;
        const v = r[i];
        if (v !== undefined && v !== "") answers[h] = v;
      });
      return {
        name: r[nameIdx],
        answers,
        updatedAt: updatedIdx >= 0 ? r[updatedIdx] ?? undefined : undefined,
      };
    });
  return { header, rows };
}

async function fetchAll(): Promise<LoadedData> {
  await ensureTabs();
  const sheets = getSheets();
  const spreadsheetId = getSheetId();
  // batchGet 1회로 3개 탭을 모두 읽어옵니다 (쿼터 절약).
  const res = await sheets.spreadsheets.values.batchGet({
    spreadsheetId,
    ranges: [
      `${QUESTIONS_TAB}!A2:E`,
      `${PARTICIPANTS_TAB}!A2:A`,
      `${RESPONSES_TAB}!A1:ZZ`,
    ],
  });
  const ranges = res.data.valueRanges ?? [];
  const qRows = (ranges[0]?.values as string[][] | undefined) ?? [];
  const pRows = (ranges[1]?.values as string[][] | undefined) ?? [];
  const rTable = (ranges[2]?.values as string[][] | undefined) ?? [];

  const { header, rows } = parseResponses(rTable);

  return {
    questions: parseQuestions(qRows),
    participants: parseParticipants(pRows),
    responsesHeader: header,
    responses: rows,
  };
}

async function loadAll(): Promise<LoadedData> {
  const now = Date.now();
  if (loadCache && loadCache.expires > now) {
    return loadCache.value;
  }
  if (inflightLoad) return inflightLoad;
  inflightLoad = (async () => {
    try {
      const value = await fetchAll();
      loadCache = { value, expires: Date.now() + LOAD_TTL_MS };
      return value;
    } finally {
      inflightLoad = null;
    }
  })();
  return inflightLoad;
}

export async function getQuestions(): Promise<Question[]> {
  return (await loadAll()).questions;
}

export async function getParticipants(): Promise<Participant[]> {
  return (await loadAll()).participants;
}

export async function getResponses(): Promise<ResponseRow[]> {
  return (await loadAll()).responses;
}

export async function getFormTitle(): Promise<string> {
  return process.env.FORM_TITLE ?? "실시간 응답 폼";
}

async function syncResponsesHeader(questions: Question[]): Promise<void> {
  const desired = ["name", ...questions.map((q) => q.id), "updatedAt"];
  const data = await loadAll();
  const current = data.responsesHeader;
  if (
    current.length === desired.length &&
    current.every((c, i) => c === desired[i])
  ) {
    return;
  }
  // 기존 응답을 새 헤더 순서로 재배치
  const currentMap = new Map<string, number>();
  current.forEach((h, i) => currentMap.set(h, i));

  const sheets = getSheets();
  const spreadsheetId = getSheetId();
  // 전체 표 다시 읽어 원본 셀 값을 확보 (header + rows)
  const existing = await sheets.spreadsheets.values.get({
    spreadsheetId,
    range: `${RESPONSES_TAB}!A2:ZZ`,
  });
  const existingRows = (existing.data.values as string[][] | undefined) ?? [];
  const rebuilt: string[][] = existingRows
    .filter((r) => (r[0] ?? "").trim().length > 0)
    .map((r) =>
      desired.map((col) => {
        const idx = currentMap.get(col);
        return idx !== undefined ? r[idx] ?? "" : "";
      }),
    );

  await clearRange(`${RESPONSES_TAB}!A1:ZZ`);
  await writeRange(`${RESPONSES_TAB}!A1`, [desired]);
  if (rebuilt.length > 0) {
    await writeRange(`${RESPONSES_TAB}!A2`, rebuilt);
  }
  invalidateAll();
}

export async function setQuestions(questions: Question[]): Promise<void> {
  await ensureTabs();
  const rows = questions.map((q) => [
    q.id,
    q.label,
    q.type,
    (q.options ?? []).join("|"),
    q.required ? "TRUE" : "FALSE",
  ]);
  await clearRange(`${QUESTIONS_TAB}!A2:E`);
  if (rows.length > 0) {
    await writeRange(`${QUESTIONS_TAB}!A2`, rows);
  }
  await syncResponsesHeader(questions);
  invalidateAll();
}

export async function setParticipants(names: string[]): Promise<void> {
  await ensureTabs();
  const clean = names.map((n) => n.trim()).filter((n) => n.length > 0);
  await clearRange(`${PARTICIPANTS_TAB}!A2:A`);
  if (clean.length > 0) {
    await writeRange(
      `${PARTICIPANTS_TAB}!A2`,
      clean.map((n) => [n]),
    );
  }
  invalidateAll();
}

export async function upsertResponse(
  name: string,
  answers: Answers,
): Promise<void> {
  await ensureTabs();
  const data = await loadAll();
  await syncResponsesHeader(data.questions);

  // syncResponsesHeader 후 캐시가 무효화됐을 수 있으므로 다시 로드
  const fresh = await loadAll();
  const header = fresh.responsesHeader.length
    ? fresh.responsesHeader
    : ["name", ...fresh.questions.map((q) => q.id), "updatedAt"];
  const nameIdx = header.indexOf("name");
  const updatedIdx = header.indexOf("updatedAt");

  const row: string[] = new Array(header.length).fill("");
  row[nameIdx] = name;
  header.forEach((h, i) => {
    if (h === "name" || h === "updatedAt") return;
    if (answers[h] !== undefined) row[i] = answers[h];
  });
  if (updatedIdx >= 0) row[updatedIdx] = new Date().toISOString();

  const existingIdx = fresh.responses.findIndex(
    (r) => r.name.trim() === name.trim(),
  );
  if (existingIdx === -1) {
    const sheets = getSheets();
    await sheets.spreadsheets.values.append({
      spreadsheetId: getSheetId(),
      range: `${RESPONSES_TAB}!A1`,
      valueInputOption: "RAW",
      insertDataOption: "INSERT_ROWS",
      requestBody: { values: [row] },
    });
  } else {
    // fresh.responses 의 인덱스는 헤더 1행을 제외한 순서 -> 시트 행은 +2
    const sheetRow = existingIdx + 2;
    await writeRange(`${RESPONSES_TAB}!A${sheetRow}`, [row]);
  }
  invalidateAll();
}
