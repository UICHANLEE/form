# 실시간 응답 폼 (Google Sheets + Vercel)

네이버 폼 / 구글 폼과 유사한 형태로, 미리 등록한 **명단에서 이름을 선택해 응답**하고 관리자는 **실시간(10초 폴링)** 으로 누가 어떤 선택을 했는지 확인할 수 있는 웹사이트입니다. 데이터는 **Google 스프레드시트**에 저장되며 **Vercel** 로 무료 배포할 수 있습니다.

## 주요 기능

- 왼쪽 명단에서 이름을 클릭 → 오른쪽 폼 응답
- 질문 유형: 단일 선택, 다중 선택, 짧은 텍스트
- 동일 이름으로 다시 접속하면 기존 응답 자동 복원 및 수정 가능
- 관리자 페이지(`/admin/[slug]`)에서 응답 테이블을 10초마다 자동 갱신
- 관리자 페이지에서 **명단 / 질문 편집**, **CSV 내보내기** 지원
- DB는 Google 스프레드시트 3개 탭(`Questions`, `Participants`, `Responses`)을 그대로 사용

## 빠른 시작

### 1. 의존성 설치 & 로컬 실행

```bash
npm install
cp .env.example .env.local
# .env.local 편집 후
npm run dev
```

### 2. Google Cloud 서비스 계정 만들기

> 이 단계는 처음이면 10~15분 정도 걸립니다. 한 번만 하면 끝이에요.
> "서비스 계정"은 **사람이 아니라 서버가 쓰는 전용 Google 계정**이라고 보면 됩니다. 이 계정 이메일에 스프레드시트 편집 권한을 주면 서버(Vercel에서 돌아가는 우리 앱)가 그 시트를 읽고 쓸 수 있게 됩니다.

#### 2-1. Google Cloud 프로젝트 생성

1. 구글 계정으로 로그인한 뒤 [Google Cloud Console](https://console.cloud.google.com/) 에 접속합니다. 결제 카드 등록은 필요 없습니다 (Sheets API는 무료).
2. 화면 상단 파란 바의 프로젝트 선택 드롭다운(보통 *"My First Project"* 라고 표시) 클릭 → **NEW PROJECT / 새 프로젝트** 버튼.
3. 이름을 자유롭게 정합니다 (예: `form-sheets`). Organization / Location은 기본값 그대로 두고 **CREATE**.
4. 상단 알림(종 모양) 아이콘에서 프로젝트 생성이 끝나면, 드롭다운에서 방금 만든 프로젝트를 선택해 활성 프로젝트로 전환합니다.

#### 2-2. Google Sheets API 활성화

1. 왼쪽 햄버거 메뉴(≡) → **APIs & Services → Library**.
2. 검색창에 `Google Sheets API` 입력 → 결과 클릭.
3. 파란 **ENABLE / 사용** 버튼을 누릅니다. (이미 켜져 있으면 "API enabled" 로 보임)

> 자주 실수: 비슷한 이름의 *Google Sheets for Marketers*, *Drive API* 등은 건드릴 필요 없습니다. 정확히 **Google Sheets API** 하나만 활성화하면 됩니다.

#### 2-3. 서비스 계정 만들기

1. 왼쪽 메뉴 → **IAM & Admin → Service Accounts**.
2. 상단 **+ CREATE SERVICE ACCOUNT**.
3. **Service account name** 에 `form-sheets-bot` 처럼 알아볼 수 있는 이름 입력. (Service account ID는 자동 생성되며 그대로 둬도 OK)
4. **CREATE AND CONTINUE** 클릭.
5. 다음 단계(*Grant this service account access to project*)는 **아무 역할도 주지 않고** 그대로 **CONTINUE → DONE** 을 눌러 건너뜁니다. (우리 앱은 스프레드시트 단위로만 권한을 받을 거라 프로젝트 레벨 IAM 역할은 필요 없음)
6. 생성된 서비스 계정 목록에서 방금 만든 행을 확인하고, **Email** 열의 주소를 복사해 둡니다.
   - 형식: `form-sheets-bot@<프로젝트ID>.iam.gserviceaccount.com`
   - 이게 `.env.local` 의 `GOOGLE_SERVICE_ACCOUNT_EMAIL` 값이자, 3단계에서 스프레드시트에 "공유"할 이메일입니다.

#### 2-4. 서비스 계정의 JSON 키 다운로드

1. 서비스 계정 목록에서 방금 만든 계정 이름 클릭.
2. 상단 탭 중 **KEYS** 선택.
3. **ADD KEY → Create new key** 클릭.
4. *Key type* 은 **JSON** 선택 → **CREATE**.
5. `프로젝트ID-xxxxxxxx.json` 같은 파일이 자동으로 다운로드됩니다. **이 파일은 비밀번호와 같으므로 절대 GitHub에 올리지 마세요.** (이 저장소의 `.gitignore` 에 `.env.local` 은 이미 포함되어 있습니다.)

JSON 파일을 텍스트 에디터로 열면 대략 아래와 같은 구조입니다.

```json
{
  "type": "service_account",
  "project_id": "form-sheets-xxxxx",
  "private_key_id": "abc123...",
  "private_key": "-----BEGIN PRIVATE KEY-----\nMIIE...\n-----END PRIVATE KEY-----\n",
  "client_email": "form-sheets-bot@form-sheets-xxxxx.iam.gserviceaccount.com",
  "client_id": "1234567890",
  "...": "..."
}
```

#### 2-5. `.env.local` 에 값 채우기

`.env.example` 을 `.env.local` 로 복사한 뒤 JSON 의 값을 옮깁니다.

- `GOOGLE_SERVICE_ACCOUNT_EMAIL` ← JSON 의 `client_email` (따옴표 없이)
- `GOOGLE_PRIVATE_KEY` ← JSON 의 `private_key` 값 **전체를 큰따옴표로 감싸서** 한 줄로 저장
- `GOOGLE_SHEET_ID` ← 다음 섹션(3단계)에서 채움
- `ADMIN_SLUG` ← 4단계에서 채움

`GOOGLE_PRIVATE_KEY` 는 특별히 주의해야 합니다. JSON 안에서는 `\n` 이 **줄바꿈을 표현하는 2글자 문자열**로 되어 있는데, `.env.local` 에서도 **그 상태 그대로** 두어야 합니다. 에디터가 실제 줄바꿈으로 바꿔버리면 인증이 실패합니다.

올바른 예 (한 줄, 큰따옴표로 감쌈):

```env
GOOGLE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\nMIIEvQIBADANBgkq...Hk=\n-----END PRIVATE KEY-----\n"
```

잘못된 예 (여러 줄로 풀어서 씀 - 동작하지 않음):

```env
GOOGLE_PRIVATE_KEY=-----BEGIN PRIVATE KEY-----
MIIEvQIBADANBgkq...
-----END PRIVATE KEY-----
```

> 팁: JSON 파일의 `"private_key": "..."` 부분을 **따옴표까지 그대로** 복사한 뒤 앞의 `"private_key": ` 만 `GOOGLE_PRIVATE_KEY=` 로 바꾸면 실수 없이 옮길 수 있습니다.

앱은 런타임에 `replace(/\\n/g, "\n")` 로 `\n` 문자열을 실제 줄바꿈으로 복원합니다 ([lib/sheets.ts](lib/sheets.ts) 참고).

#### 2-6. (나중에) Vercel에 올릴 때

Vercel Dashboard → 프로젝트 → **Settings → Environment Variables** 에 같은 이름으로 값을 추가합니다. 이때도 `GOOGLE_PRIVATE_KEY` 는 `\n` 이 포함된 한 줄 문자열 그대로 붙여넣으면 됩니다 (Vercel 입력창은 값 안의 `\n` 을 줄바꿈으로 변환하지 않습니다).

#### 자주 겪는 오류

| 증상 | 원인 / 해결 |
| --- | --- |
| `error:1E08010C:DECODER routines::unsupported` | `GOOGLE_PRIVATE_KEY` 의 `\n` 이 실제 줄바꿈으로 바뀌었거나, 앞뒤에 `"` 를 빼먹음. JSON 에서 다시 복사. |
| `The caller does not have permission` | 3단계에서 **서비스 계정 이메일을 시트에 공유하지 않음**. 편집자 권한으로 다시 공유. |
| `Google Sheets API has not been used in project ...` | 2-2 단계에서 API 활성화를 안 했거나, 다른 프로젝트에서 활성화함. 현재 프로젝트가 맞는지 확인. |
| `Requested entity was not found` | `GOOGLE_SHEET_ID` 가 잘못됨. URL에서 `/d/` 뒤, `/edit` 앞 문자열을 정확히 복사. |

### 3. 대상 스프레드시트 만들기 & 공유

1. 새 Google 스프레드시트를 생성합니다.
2. 상단에서 **공유(Share)** → 방금 만든 서비스 계정 이메일을 **편집자(Editor)** 로 추가.
3. 스프레드시트 URL에서 `/d/<SHEET_ID>/` 부분이 `GOOGLE_SHEET_ID` 입니다.

> 첫 실행 시 `Questions`, `Participants`, `Responses` 탭과 헤더가 자동으로 생성됩니다.

### 4. 관리자 슬러그 생성

```bash
openssl rand -hex 16
```

출력된 값을 `ADMIN_SLUG` 에 넣습니다. 관리자 페이지 주소는 `/admin/<ADMIN_SLUG>` 가 됩니다. **이 URL을 아는 사람만 관리자 기능을 쓸 수 있으니 외부에 노출하지 마세요.**

### 5. 사용 흐름

1. `/admin/<slug>` 접속 → **명단 편집**으로 참여자 이름을 줄바꿈 구분으로 붙여넣기
2. 같은 페이지의 **질문 편집**으로 질문(예: "옷 사이즈") 추가, 유형 선택(단일/다중/텍스트), 선택지 입력(S / M / L / XL …)
3. 참여자에게 `/` 링크 공유
4. 참여자가 자신의 이름을 선택하고 옵션을 체크 → 응답 저장
5. 관리자 대시보드가 10초마다 갱신되어 누가 뭘 선택했는지 표로 확인

## Vercel 배포

1. 이 저장소를 GitHub에 push
2. [Vercel](https://vercel.com/new)에서 해당 저장소 Import
3. **Environment Variables** 에 `.env.local` 의 모든 값을 동일하게 입력
   - `GOOGLE_PRIVATE_KEY` 는 이스케이프된 줄바꿈(`\n`) 그대로 저장해야 합니다.
4. Deploy → 제공된 도메인의 `/` (참여자) 와 `/admin/<slug>` (관리자)에 접속

## 스프레드시트 구조

| 탭 | 컬럼 | 비고 |
| --- | --- | --- |
| `Questions` | `id`, `label`, `type`, `options`, `required` | `type` = `select` / `multi` / `text`. `options` 는 `\|` 로 구분. |
| `Participants` | `name` | 한 행에 한 명 |
| `Responses` | `name`, `<questionId...>`, `updatedAt` | 질문을 수정하면 자동으로 헤더가 동기화됩니다. 다중 선택은 `\|` 로 join 저장. |

관리자 UI를 쓰지 않고 시트에서 직접 편집해도 됩니다.

## 폴더 구조

```
app/
  page.tsx                 참여자 화면
  admin/[slug]/page.tsx    관리자 대시보드 (슬러그 검증)
  api/
    form/route.ts          공개: 질문/명단/내 응답 조회
    responses/route.ts     공개 POST: 응답 저장 / 관리자 GET: 응답 전체
    admin/questions/route.ts
    admin/participants/route.ts
components/                NameList, QuestionField, ResponseTable, QuestionEditor, ...
lib/
  sheets.ts                Google Sheets API 래퍼 + 10초 캐시 + batchGet 최적화
  types.ts                 Zod 스키마 & 타입
  admin-auth.ts            ADMIN_SLUG 검증 (헤더/쿠키/쿼리)
```

## 보안 메모

- 관리자 페이지는 **URL 비공개 슬러그**만으로 보호됩니다. 필요 시 Vercel의 **Password Protection** 기능을 추가로 활성화하세요.
- 참여자 제출 시 서버에서 `Participants` 명단에 존재하는 이름인지 검증합니다.
- 본인 확인 없이 이름만으로 동작하므로, 참여자끼리 서로의 응답을 덮어쓸 가능성이 있습니다. 조직 내부용으로만 사용하세요.

## 라이선스

MIT.
