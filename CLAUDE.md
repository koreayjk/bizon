# 개발 계획서 — 초기판, 도매 마켓 기준 (Claude Code용)

> **2026-12-30 컨셉 정리([docs/concept.md](./docs/concept.md))가 이 계획서보다 우선한다.** 아래 1~12번은 "도매 마켓" 기준의 초기 계획서이고, 충돌하는 부분은 concept.md를 따른다. 컨셉 논의 중에는 코드를 고치지 않는다.
>
> 이 문서는 저장소 루트의 `CLAUDE.md`다. (처음에는 Penorix 사이트 저장소의 `bizon/` 폴더에서 시작했고, 2026-12-31에 이 별도 저장소로 분리했다. Penorix 사이트 저장소와는 무관하다.)

@AGENTS.md
> 앱 이름은 미정이다. 코드에서는 이름을 한 곳(`config/brand.ts`)에서만 정의하고, 임시 이름은 `Bizon`으로 둔다.

---

## 1. 한 줄 정의

전 세계 사업자 누구나 들어와서 도매로 사고파는 B2B 마켓플레이스.
바이어가 "이런 물건 구합니다"를 올리면 셀러들이 견적을 보내고(견적 요청 방식), 셀러가 올린 상품을 바이어가 찾아서 문의할 수도 있다(상품 목록 방식).

## 2. 확정된 사업 결정

| 항목 | 결정 |
|---|---|
| 대상 | 국제 사업. 누구나 가입 가능 |
| 언어 | 영어 기본, 한국어 지원. 처음부터 다국어 구조로 만든다 |
| 기본 수익 | 셀러 멤버십 + 견적 응답 크레딧 |
| 추가 수익 | 플랫폼 결제를 쓴 거래에만 낮은 수수료(1~3%) |
| 바이어 | 무료 |
| 분류 | 업종 / 역량 / 가입 시기 / 신뢰도, 네 축 |
| 신뢰 | 인증 3단계 + 활동 등급 |

## 3. 아직 정하지 않은 것 (임시값으로 개발, 설정에서 바꿀 수 있게)

| 항목 | 임시값 |
|---|---|
| 앱 이름 | Bizon |
| 첫 타깃 업종·지역 | 정하지 않음. 업종 분류는 범용으로 시작 |
| 견적 응답 1회 비용 | 1 크레딧 |
| 가입 시 무료 크레딧 | 10 크레딧 |
| 연락처 공개 시점 | 바이어가 견적을 수락한 순간 |
| 멤버십 가격 | 정하지 않음. 요금제 표만 만들어 둠 |

이 값들은 전부 `config/` 또는 DB 설정 테이블에 두고, 코드 곳곳에 숫자로 박아 넣지 않는다.

---

## 4. 만드는 방식

### 기술 구성
- **프레임워크:** Next.js (App Router) + TypeScript + Tailwind CSS
- **백엔드:** Supabase (Postgres, Auth, Storage, Realtime, Edge Functions)
- **배포:** GitHub → Vercel 자동 배포
- **형태:** 반응형 웹앱(PWA)으로 먼저 출시. 휴대폰 화면을 기준으로 설계한다
- **앱스토어:** 웹이 검증된 뒤 Capacitor로 감싸서 iOS / Android 출시
- **결제:** 2단계에서 Stripe(멤버십·크레딧), 3단계에서 Stripe Connect(거래 결제)
- **다국어:** next-intl. 모든 화면 문구는 번역 파일에서 가져온다

### 웹앱을 먼저 만드는 이유
- B2B 사용자는 PC에서 견적서·엑셀을 다루는 경우가 많다
- 앱스토어 심사 없이 바로 고치고 배포할 수 있다
- 검색으로 유입된다(상품·업체 페이지가 검색에 잡힘)
- 코드 한 벌로 나중에 앱까지 만든다

### 단일 HTML 파일로 만들지 않는 이유
화면 수가 많고, 권한 구분(셀러·바이어·관리자)과 결제가 들어간다. 파일을 나눠야 Claude Code가 한 부분씩 안전하게 고칠 수 있다.

---

## 5. 사용자와 역할

- **업체(Company):** 모든 활동의 주체. 한 업체가 셀러이면서 바이어일 수 있다
- **구성원(Member):** 업체에 속한 사람 계정. 1단계에서는 업체당 1명
- **관리자(Admin):** 인증 심사, 신고 처리, 분류 관리

## 6. 분류 체계

### 업종 (2단계 분류 + 역할 태그)
- 대분류 → 중분류. 예: Food & Beverage → Snacks
- 역할 태그: Manufacturer, Wholesaler, Distributor, Importer, Exporter, Retailer, Agent

### 역량
- **규모 등급:** Scout → Ranger → Captain → Titan (직원 수·연 거래 규모 기준, 자가 신고 후 인증)
- **역량 배지:** 배송 범위(지역 / 전국 / 국제), 보유 시설(창고, 냉장·냉동, 자체 공장), 거래 조건(최소 주문 수량, 샘플 제공, 무역 조건)

### 가입 시기
- Founding (초기 가입자) / Pioneer (출시 첫 해) / Since 20XX

### 신뢰도
- **인증 단계:** Unverified → Business Verified(사업자 서류 확인) → Advanced Verified(현장·실적 확인)
- **활동 등급:** 응답률, 응답 속도, 거래 완료 수, 리뷰 평점으로 자동 계산

---

## 7. 핵심 흐름

### 견적 요청 흐름 (가장 먼저 완성)
1. 바이어가 견적 요청을 올린다 (품목, 수량, 희망 단가, 납기, 배송지)
2. 업종이 맞는 셀러에게 알림이 간다
3. 셀러가 크레딧 1개를 써서 견적을 보낸다 (단가, 최소 수량, 납기, 조건)
4. 바이어가 견적들을 비교하고 하나를 수락한다
5. 수락 순간 양쪽 연락처가 공개되고 대화방이 열린다
6. 거래가 끝나면 서로 리뷰를 남긴다

### 상품 목록 흐름
1. 셀러가 상품을 올린다 (사진, 단가 구간, 최소 주문 수량)
2. 바이어가 검색·필터로 찾는다
3. 바이어가 문의하면 해당 상품에 대한 견적 요청이 만들어진다 → 위 흐름으로 합류

### 직거래 이탈 방지
- 견적 수락 전까지 연락처·업체 상세 주소를 가린다
- 대화 중 전화번호·이메일·메신저 ID를 감지해 가린다 (수락 전)
- 수익을 연결 시점(크레딧)에 받으므로, 이후 직거래를 해도 손해가 없다
- 플랫폼 안 거래에는 실적 기록·리뷰·결제 보호가 붙는다

---

## 8. 개발 단계

### 1단계 — 핵심 기능 (결제 없음)
- [ ] 가입·로그인 (이메일, Google)
- [ ] 업체 프로필 작성 (업종, 역할 태그, 규모, 역량 배지)
- [ ] 견적 요청 올리기 / 목록 / 상세
- [ ] 견적 보내기 (크레딧 차감, 무료 크레딧만 사용)
- [ ] 견적 비교·수락 → 연락처 공개
- [ ] 1:1 대화 (Supabase Realtime)
- [ ] 상품 등록·검색·필터
- [ ] 사업자 인증 신청 (서류 업로드) + 관리자 승인 화면
- [ ] 영어·한국어 전환
- [ ] 알림 (앱 내 + 이메일)

### 2단계 — 수익
- [ ] Stripe로 크레딧 구매
- [ ] 셀러 멤버십 (월 크레딧 포함, 상단 노출, 배지)
- [ ] 리뷰·활동 등급 자동 계산
- [ ] 신고·차단

### 3단계 — 거래 결제와 앱
- [ ] Stripe Connect로 플랫폼 결제 + 수수료
- [ ] 거래 실적 기록, 재주문
- [ ] Capacitor로 iOS / Android 출시, 푸시 알림

**1단계에서 하지 않는 것:** 플랫폼 결제, 물류 연동, 자동 번역, 업체 내 여러 구성원, 앱스토어 출시.

---

## 9. 데이터 구조 (Supabase)

| 테이블 | 주요 내용 |
|---|---|
| `profiles` | 사용자 계정 (auth.users와 1:1), 언어, 관리자 여부 |
| `companies` | 업체명, 국가, 소개, 규모 등급, 인증 단계, 가입 시기 구분, 활동 점수 |
| `company_members` | 사용자 ↔ 업체 연결, 역할 |
| `company_contacts` | 전화·이메일·주소. **별도 테이블로 분리해 수락 전에는 읽지 못하게 한다** |
| `categories` | 업종 분류 (부모-자식 구조) |
| `company_categories` | 업체 ↔ 업종 |
| `company_tags` | 역할 태그, 역량 배지 |
| `products` | 상품, 사진, 단가 구간, 최소 주문 수량, 업종 |
| `rfqs` | 견적 요청 (바이어 업체, 품목, 수량, 희망 단가, 납기, 상태) |
| `quotes` | 견적 (견적 요청, 셀러 업체, 단가, 조건, 상태) |
| `deals` | 수락된 견적에서 만들어지는 거래 기록 |
| `conversations` / `messages` | 대화방과 메시지 |
| `credit_ledger` | 크레딧 증감 내역 (잔액은 합계로 계산) |
| `verifications` | 인증 신청, 서류 파일, 심사 결과 |
| `reviews` | 거래별 상호 리뷰 |
| `notifications` | 알림 |
| `app_settings` | 크레딧 비용, 무료 크레딧 수 등 운영 설정 |

### 보안 규칙
- 모든 테이블에 행 단위 보안(RLS)을 켠다
- `company_contacts`는 본인 업체, 또는 수락된 거래(`deals`)의 상대 업체만 읽을 수 있다
- 크레딧 차감과 견적 생성은 하나의 DB 함수 안에서 함께 처리한다 (한쪽만 실행되는 일이 없게)
- 크레딧 증감, 인증 단계 변경은 서버 쪽에서만 한다. 브라우저에서 직접 쓰지 못하게 막는다
- 서비스 키는 브라우저 코드에 넣지 않는다

---

## 10. 화면 목록 (1단계)

1. 첫 화면 (소개 + 최근 견적 요청·상품)
2. 가입 / 로그인
3. 업체 프로필 작성 (단계별)
4. 홈 (역할에 따라: 내 업종의 견적 요청 / 내가 올린 요청의 견적들)
5. 견적 요청 목록·필터
6. 견적 요청 상세 + 견적 보내기
7. 견적 요청 올리기
8. 받은 견적 비교
9. 상품 목록·검색
10. 상품 상세
11. 상품 등록·관리
12. 업체 공개 프로필 (배지·등급·리뷰)
13. 대화
14. 내 크레딧
15. 인증 신청
16. 설정 (언어, 알림)
17. 관리자: 인증 심사, 업종 관리, 신고

## 11. 디자인 방향

- 친근하지만 저렴해 보이지 않게. 업무용 도구의 단정함
- 휴대폰 화면 기준으로 먼저 만들고 PC로 넓힌다
- 신뢰 요소(인증 배지, 등급, 응답률)를 목록 카드에서 바로 보이게 한다
- 색·로고는 이름 확정 후 정한다. 그 전까지는 중립적인 색 변수만 정의한다

---

## 12. Claude Code 작업 규칙

- 한 번에 한 기능씩 만든다. 기능마다 동작을 확인한 뒤 커밋한다
- DB 변경은 전부 `supabase/migrations/`에 파일로 남긴다
- 새 테이블을 만들면 같은 변경 안에서 RLS 정책도 함께 만든다
- 화면 문구를 코드에 직접 쓰지 않는다. `messages/en.json`, `messages/ko.json`에 넣는다
- 앱 이름은 `config/brand.ts`에서만 가져온다
- 금액은 정수(최소 단위)와 통화 코드로 저장한다
- 시간은 UTC로 저장하고 화면에서 사용자 시간대로 보여 준다
- 결제·삭제·운영 DB 변경은 실행 전에 나에게 확인받는다

---

## 13. 구현 현황과 메모 (작업하면서 갱신)

### 폴더 구조
```
bizon/
  config/brand.ts            앱 이름 (여기서만 정의)
  config/defaults.ts         app_settings 행이 없을 때 쓰는 기본값 (정답은 DB의 app_settings)
  messages/en.json, ko.json  모든 화면 문구. `npm run check:i18n`이 두 파일의 키가 같은지 검사
  src/proxy.ts               next-intl 언어 라우팅 + Supabase 세션 갱신 + 로그인 필요 경로 보호
  src/i18n/                  routing / navigation / request
  src/lib/supabase/          server.ts (서버), client.ts (브라우저)
  src/app/[locale]/          화면: 첫 화면, (auth)/login·signup, onboarding, (app)/ 아래 home(피드)·market·post/new·deals·company (로그인+업체 필요, 하단 탭)
  src/app/auth/callback/     이메일 확인·Google 로그인 후 돌아오는 곳
  supabase/migrations/       DB 변경 전부 (테이블 + RLS를 같은 파일에서 만든다)
  supabase/tests/            plain Postgres에서 마이그레이션과 RLS를 검증하는 테스트
```

### 지금까지 끝난 것 (1단계 중)
- [x] 프로젝트 골격 (Next.js 16 + TypeScript + Tailwind 4 + next-intl, 영어/한국어)
- [x] Supabase 연결 설정, `.env.example`
- [x] 9번 데이터 구조 전체 마이그레이션 + RLS, 서버 함수(`create_company`, `submit_quote`, `accept_quote`, `review_verification`)
- [x] 가입·로그인(이메일, Google), 업체 프로필 4단계 작성, 홈(업체 요약·크레딧 잔액)
- [x] 하단 탭 5개(홈·마켓·글쓰기·거래·내 업체)와 피드: 글 5종류 올리기, 관련순 목록·종류 필터, 관심·저장, 공개 질문·답변, 내 글 삭제 (거래 탭: 요청·견적·거래·채팅)
- [x] 마켓: 상품·서비스 등록(수량별 단가·최소주문·사진 최대 5장)·수정·공개/임시저장/보관/삭제, 검색(제목·설명)·종류·업종 필터, 상세, 내 등록 목록. 제목·설명·가격메모에 연락처 입력 차단(마이그레이션 8)
- [x] 견적 요청(RFQ) 보내기: 거래 탭 '내 요청 / 열린 요청', 요청 작성(마켓 상세의 '견적 요청'에서 등록 내용 자동 입력, 수량·희망 단가·필요일·배송지·유효기간 7/14/30일), 상세, 마감·취소·다시 열기.
- [x] 견적 보내기·수락: 열린 요청에서 견적 보내기(단가·최소수량·납기·조건, 크레딧 차감은 submit_quote), 구매자는 받은 견적을 가격순으로 보고 한 번 더 확인 후 수락(accept_quote) → 거래 생성, 연락처 공개(거래 상세). 보낸 견적·성사된 거래 탭. 견적 조건에 연락처 입력 차단(마이그레이션 9)
- [x] 채팅: 거래 상세에서 '채팅 열기' → 거래 상대와 1:1 대화(accept_quote가 만든 conversations 사용). 보내기는 서버 액션(RLS가 두 업체만 허용), 새 메시지는 6초마다 확인(폴링). (실시간 구독은 아래 항목)
- [x] 실시간 채팅: 채팅 화면이 Supabase Realtime(messages INSERT, conversation_id 필터, RLS로 두 업체만 수신)으로 새 메시지를 즉시 표시, '실시간 연결됨/연결 중' 상태 표시. 연결이 끊기면 6초 폴링으로 대체, 연결 중에는 30초 안전망 폴링. 마이그레이션 19(messages를 realtime 발행에 포함, 재실행 안전)
- [x] 이메일·푸시 알림: 알림 설정 `/notifications/settings`(이메일·푸시 켜고 끄기, 이 기기 푸시 켜기), 발송은 `POST|GET /api/notifications/dispatch`(헤더 `Authorization: Bearer $CRON_SECRET`, 서비스 롤 키는 서버 전용)가 `claim_notification_deliveries()`로 미발송 알림을 한 번만 집어 Resend 이메일 + Web Push(VAPID)로 보냄. 채널은 환경 변수(`.env.example` 참고)가 있을 때만 켜지고 없으면 아무것도 집지 않음. 만료된 푸시 구독(404/410)은 자동 삭제. 실패는 재시도하지 않음. 호출 주기는 Vercel Cron(Pro는 분 단위) 또는 Supabase pg_cron+pg_net으로 외부에서 설정. 마이그레이션 20(기존 알림은 발송 완료로 표시해 과거 알림이 메일로 나가지 않음)
- [x] 회원 탈퇴(스토어 필수): `/account/delete`(업체 탭·온보딩 화면에서 링크, 체크 후 삭제), `delete_my_account()`(마이그레이션 21): 진행 중인 거래가 있으면 거부, 회사에 나만 남은 경우 상품·글·진행 중 요청·낙찰 안 된 견적·연락처 삭제하고 거래 내역이 있으면 '탈퇴한 업체'로 비워 두고 없으면 회사 삭제, 다른 구성원이 있으면 나만 탈퇴, 내가 보낸 채팅 메시지는 함께 삭제. 파일(로고·상품 사진·인증 서류)은 서버가 서비스 키로 삭제(키 없으면 건너뜀). 출시 필수 기능(B) 1/3: 탈퇴 완료, 신고·차단·약관 화면 남음
- [x] 신고·차단(스토어 필수, UGC): 마이그레이션 22. `blocks`(업체가 업체를 차단, 서로 양방향으로 글·댓글·상품·진행 중 요청이 안 보임, 차단당한 쪽은 견적 못 보냄, 이미 있는 거래·채팅은 그대로)과 `reports`(글·댓글·상품·업체 신고, 직접 insert 불가 `submit_report()`만, 하루 20건 제한, 중복 신고 거부). 숨김은 restrictive RLS(`is_blocked_with`), 관리자는 `resolve_report()`로 삭제(글·댓글은 삭제, 상품은 archived) 또는 문제 없음 처리, 새 신고는 관리자 알림(`report_submitted`). 화면: `/report?type=&id=`, `/company/blocked`, `/admin/reports`, 업체 프로필의 차단·신고 버튼. 업체 신고는 삭제 대상이 아님(차단만). 출시 필수 기능(B) 2/3: 약관·개인정보 화면 남음
- [x] 이용약관·개인정보처리방침(스토어 필수): 공개 페이지 `/terms`, `/privacy`(로그인 없이 열림), 모든 화면 하단 푸터 링크, 가입 화면에 동의 체크박스(필수, 서버에서도 검사 `terms_required`)와 구글 로그인 안내 문구. 본문은 `messages/*.json`의 `legal.terms/privacy.sections`(배열, 항목이 `- `로 시작하면 목록), 운영자 이름·문의 이메일·준거법은 `config/legal.ts`(지금은 [괄호] 자리표시자). **초안이며 법률 검토 전**: `legal.draft=true`인 동안 페이지에 초안 배너 표시, 검토 후 false. 동의 시각은 DB에 저장하지 않음(필요하면 profiles에 컬럼 추가). 분석·오류 모니터링·결제를 붙이면 방침을 먼저 고칠 것. 출시 필수 기능(B) 3/3 완료, 앱 아이콘·오류 모니터링 남음
- [x] 오류 모니터링(외부 서비스 없이, 마이그레이션 23): `error_logs`(같은 오류는 지문으로 묶어 횟수만 올림, 최대 2000종, 1분에 새 종류 200개 초과 무시, 처리 후 30일·마지막 발생 후 90일 지나면 정리) + `log_error()`(비로그인도 호출 가능, 읽기·직접 쓰기 불가) + `resolve_error()`(관리자). 수집: 서버는 `src/instrumentation.ts`(`onRequestError`), 브라우저는 `ErrorReporter`(window error·unhandledrejection)와 `[locale]/error.tsx`·`global-error.tsx` → `/api/errors`(Origin 검사, 분당 30건, 20KB 제한)가 계정 ID와 함께 기록. `src/lib/error-log.ts`가 이메일·토큰·긴 숫자·UUID를 지우고 경로의 UUID를 `:id`로 바꿈(소음 `NEXT_REDIRECT`, `ResizeObserver`, 네트워크 실패는 제외). 화면 `/admin/errors`(관리자 카드에서 링크, 해결 처리, 다시 발생하면 자동으로 다시 열림). 개인정보처리방침에 오류 보고 저장을 명시함. 알림(새 오류 발생 시 관리자에게 푸시·이메일)은 아직 없음. 출시 필수 기능(B)은 앱 아이콘만 남음 → 아래 항목으로 완료
- [x] 임시 앱 아이콘과 설치 설정(PWA, 스토어 필수 B 완료): 아이콘은 **임시**(슬레이트 바탕에 겹친 두 원), `node scripts/generate-icons.mjs`가 `public/icons/`(192·512·마스커블 512·svg), `src/app/icon.png`·`apple-icon.png`·`favicon.ico`를 한 번에 만든다(ImageMagick `convert`와 Next가 깔아 두는 `sharp` 필요). 최종 로고가 정해지면 이 스크립트의 `mark()`만 바꿔 다시 실행하고 색은 `config/brand.ts`와 맞춘다. `src/app/manifest.ts`: `start_url=/home`(로그인 상태면 바로 피드, 아니면 로그인), standalone, 세로, 업무(business) 카테고리, 아이콘 3종. 레이아웃 메타에 iPhone용 `appleWebApp`(주소창 없이 열기, 홈 화면 이름)과 전화번호 자동 링크 끄기. 피드 상단 `InstallHint`: 브라우저가 설치를 지원하면 [설치] 버튼, iPhone은 공유 → 홈 화면에 추가 안내, 카카오톡·네이버·인스타그램 안의 브라우저는 "Safari나 Chrome에서 열기" 안내, 이미 설치했거나 [나중에]를 누르면 숨김(localStorage). 설치 이벤트는 한 번만 오므로 루트 레이아웃의 `InstallCapture`가 먼저 받아 `src/lib/install-prompt.ts`에 보관. 앱 이름은 여전히 `config/brand.ts`에만 있음(매니페스트 `description`은 영어 고정). 서비스 워커는 푸시 알림용 `public/sw.js`뿐이며 오프라인 화면은 없음. 다음: 안드로이드 TWA 포장(1/11~), iOS Capacitor 포장(1/18~)
- [x] 글 사진과 프로필 소식 탭(마이그레이션 없음): 글에 사진 최대 4장(`MAX_POST_IMAGES`). 소식·팝니다·특가·구해요 글만(`kindAllowsPhotos`), 거래 완료 글은 시스템이 쓰므로 제외. 기존 `ImageUploader`(`max` 속성 추가)로 브라우저에서 `product-images/{내 업체ID}/{uuid}.확장자`에 바로 올림(기존 버킷·정책 재사용, DB의 `posts.image_paths`와 insert 권한도 이미 있었음). `createPostAction`이 서버에서 다시 검사: 이름 형식(uuid/uuid.png|jpg|webp)·내 업체 폴더·4장 이하, 아니면 `invalid_image`/`too_many_images`. 피드 카드 `PostPhotos`가 사진 1장은 넓게, 2장 이상은 2열로 보여 주고 탭하면 원본이 새 탭에 열림. 글 삭제 시 사진 파일도 함께 지움(실패해도 무시), 계정 삭제 때도 글 사진을 모아 지움. 사진 속 연락처는 자동 검사 불가 → 입력 화면에 안내 문구만 있고 신고 기능에 의존. 업체 프로필은 탭(상품·서비스 / 소식 / 후기, `?tab=`)으로 나눔: 소식 탭은 그 업체의 글 최근 20개를 `PostCard`로 보여 주며(관심·저장·댓글 그대로 동작, 차단·신고 정책은 RLS가 처리) 선택한 탭의 자료만 불러옴. 피드와 프로필이 같은 조회는 `src/lib/feed-data.ts`(`FEED_POST_SELECT`, `loadPostExtras`)로 합침. 다음: 명부(업체 검색), 그룹·스토리는 출시 후로 미룰지 결정
- [x] 명부(업체 검색, 마이그레이션 없음): `/directory`(로그인 필요, `src/proxy.ts` 보호 목록에 추가). 마켓 화면 위쪽 [명부] 버튼으로 들어감. 이름 검색(`ilike`), 국가, 업종(대분류는 소분류 포함, 마켓과 같은 방식), 업체 유형(`ROLE_TAGS`), 인증 업체만. 업종·유형 필터는 `!inner` 조인으로 걸러 냄. 정렬은 인증 단계 높은 순 → 이름순, 20개씩 쪽 이동(`?page=`, 한 개 더 불러와 다음 쪽 여부 판단, 필터는 쪽 이동에도 유지). 내 업체와 내가 차단한 업체는 목록에서 뺌. 잘못된 필터 값은 무시. 업체 공개 조회(`companies_select_all`)를 그대로 써서 DB 변경 없음. 아직 없음: 그룹별 명부(그룹 기능이 생길 때), 업체 규모 필터, 정렬 선택, 수천 개가 되면 이름 검색용 인덱스(`pg_trgm`) 필요. 다음: 그룹·스토리를 출시 후로 미룰지 결정
- [x] 베타 테스트 준비(마이그레이션 없음): 계획·체크리스트·테스터 안내문·역할별 "해 볼 일"·운영자 지정 SQL·출시 판단 기준은 `docs/beta.md`. 결정 기록: 그룹·스토리는 스토어 출시 후로 미룸(`docs/concept.md` 3-1). 앱 안에는 `config/beta.ts`의 `feedbackUrl`(의견 폼 주소, 지금은 빈 값)을 넣으면 모든 화면 하단에 [의견 보내기] 링크가 나타남(`SiteFooter`, 빈 값이면 숨김). 1단계 남은 일은 기능이 아니라 실서버 연결·베타·스토어 포장
- [x] 안드로이드 앱(TWA) 준비: 설계·절차·체크리스트는 `docs/android.md`. `android/twa-manifest.json`(Bubblewrap 설정 원본, 패키지 ID `com.bizon.app`과 주소 `bizon-mu.vercel.app`은 **임시**, 패키지 ID는 플레이 등록 후 변경 불가), `config/android.ts`(패키지 ID, 서명 인증서 SHA-256 지문 목록), 웹 `/.well-known/assetlinks.json`(`src/app/.well-known/assetlinks.json/route.ts`, 지문이 없으면 `[]`), `npm run check:android`(두 설정의 패키지 ID 일치 검사), `.gitignore`에 키스토어·빌드 산출물. 임시 키로 빌드해 APK·AAB 생성과 서명 검증(패키지·minSdk 24·시작 주소 /home)까지 확인함, 실제 폰 설치·푸시·전체 화면은 **미확인**. 남은 일: 도메인·앱 이름·패키지 ID 확정, 업로드 키 생성·백업(사용자), 플레이 콘솔 지문을 `config/android.ts`에 넣기, 구글 로그인 창 동작 실기기 확인
- [x] 아이폰 앱(Capacitor) 뼈대: 안내·심사 위험·체크리스트는 `docs/ios.md`. `ios-app/`(별도 package.json, 웹 빌드와 분리): `capacitor.config.ts`(번들 ID `com.bizon.app`·주소 `bizon-mu.vercel.app` **임시**, `server.url`로 실제 사이트를 불러옴, `appendUserAgent: "BizonApp"`), 생성된 `ios/` Xcode 프로젝트(Capacitor 7), 세로 고정·암호화 질문 false, 아이콘 1024와 시작 화면은 `scripts/generate-icons.mjs`가 생성. 웹 쪽: `src/lib/native-app.ts`의 `isIosApp()`이 사용자 에이전트의 `BizonApp`을 보고 로그인·가입 화면에서 구글 버튼을 숨김(구글이 내장 웹뷰 로그인을 막고, 애플 4.8이 동등한 대안을 요구). **Xcode가 없어 빌드·실행은 못 해 봄**(Mac에서 `npx cap sync ios` 후 Xcode). 위험: 애플 4.2(웹 감싸기) 거절 가능 → 앱 전용 푸시(APNs)가 필요하나 아직 없음(웹 푸시는 아이폰 앱에 안 닿음, 새 테이블·비밀 값이 필요한 별도 작업). 남은 일: Apple Developer 가입, 번들 ID·이름·도메인 확정, Mac에서 실행 확인, 앱 전용 푸시, 스토어 자료
- [x] 오류 알림·프로필 더 보기·점검 도구(2027-01-02): 마이그레이션 25(`20261231101800_error_alerts.sql`, **운영 DB에 아직 적용 안 함**: `log_error()`를 같은 서명으로 교체, **처음 보는 종류의 오류**가 들어오면 관리자에게 `error_reported` 알림, 관리자마다 30분에 1번까지, 이미 있는 오류가 다시 나면 알리지 않음. 알림 종류와 문구 추가, 벨을 누르면 `/admin/errors`). 프로필 글 탭에 [글 더 보기](`?tab=posts&n=40`처럼 20개씩, 최대 200). `next.config.ts`에 보안 헤더(X-Frame-Options DENY, nosniff, Referrer-Policy, Permissions-Policy)와 `poweredByHeader: false`(CSP는 아직 없음). `npm run check:live -- <주소>`: 배포된 사이트를 밖에서 점검(쓰기·계정 없음, ok/WARN/FAIL). 손으로 보는 실서버 점검표는 `docs/go-live.md`. 스토어 제출 자료 초안(설명 영·한, 키워드, App Privacy·Data safety 표, 심사 메모, 등급 답변)은 `docs/store-listing.md`(이름·이메일·시험 계정은 자리표시자)
- [x] 모든 임베드 조회(`select("x:companies(...)")`)는 외래키 열을 명시(`companies!company_id(...)`)해야 함(2027-01-02): 실서버에서 `posts`↔`companies`가 여러 경로(직접 + post_interests 등)라 PGRST201로 피드가 비었음. 모의 서버는 이 오류를 못 잡으므로 새 조회를 쓸 때 항상 힌트를 붙일 것
- [x] 구글 로그인 버튼은 `GOOGLE_LOGIN=on`(서버 환경 변수)일 때만 보임(2027-01-02): Supabase에서 구글 제공자를 켜기 전에 누르면 `provider is not enabled` 오류 화면이 나와서 기본값을 숨김으로 바꿈. 켜는 순서: Supabase Authentication > Providers에서 Google 사용 → Vercel에 `GOOGLE_LOGIN=on` 저장 → 재배포. 아이폰 앱 안에서는 계속 숨김(`showGoogleLogin()`, `src/lib/native-app.ts`)
- [x] 접근성 점검(2027-01-02, `docs/accessibility.md`): axe-core로 34개 화면(영·한, 로그인 전·후, 390·320px) 위반 0건으로 정리. 보조 글자색 대비(`--color-muted` #556377), 머리글·바닥글 이동 영역 이름, 404 제목, 알림 종 라벨, 본문 건너뛰기 링크, `max-sm:hidden`(기존 `hidden sm:inline-flex`는 숨겨지지 않던 버그), 마켓 버튼 줄바꿈, 큰 글자에서 머리글·하단 탭 줄바꿈, 움직임 줄이기. 실제 화면 읽기(VoiceOver·TalkBack) 확인은 안 함
- [x] 앱 전용 푸시(아이폰) **코드 완성, 실기기 확인 전** (`docs/push-native.md`): 마이그레이션 24(`20261231101700_native_push.sql`, **운영 DB에 아직 적용 안 함**: `device_tokens` 테이블은 직접 읽기·쓰기 불가, 앱은 `register_device_token`/`unregister_device_token` 함수만 호출, 같은 폰이 다른 계정으로 로그인하면 토큰이 새 계정으로 이동, 1인당 10대, 계정 삭제 시 함께 삭제, `claim_notification_deliveries`가 `devices`도 반환하도록 교체). 서버 `src/lib/notify/apns.ts`(Node 기본 `http2`·`crypto`만 사용, .p8로 ES256 JWT 서명·40분 캐시, 운영/샌드박스 서버, `BadDeviceToken`이면 반대 서버로 재시도 후 `environment`를 고쳐 저장, 410 Unregistered·양쪽 거부는 토큰 삭제, 그 외 오류는 재시도 없음)와 `dispatch.ts`(웹 푸시와 같은 `push_enabled` 설정 공유, 결과에 `apns` 개수). 환경 변수 `APNS_KEY_ID/TEAM_ID/BUNDLE_ID/PRIVATE_KEY`(비밀, 사용자가 Vercel에 직접 저장, 없으면 이 채널만 꺼짐). 웹: `src/lib/native-push.ts`(`window.Capacitor` 감지, 알림의 `url`은 `/xx/...` 경로만 허용), `PushSetup`에 앱 분기, `NativePushBridge`(앱 실행 때 토큰 갱신, 알림 누르면 해당 화면), `SignOutForm`(로그아웃 전에 토큰 삭제). 앱: `@capacitor/push-notifications`, `AppDelegate.swift` 토큰 전달, `App.entitlements`(`aps-environment`)와 빌드 설정, 포그라운드에서도 알림 표시. 처리방침에 기기 토큰·애플 푸시 서비스 추가(`config/legal.ts` 날짜 갱신). 테스트: 로컬 Postgres 규칙 검사 통과, 모의 APNs `run-apns`, 가짜 Capacitor `run-nativepush`, 기존 dispatch·notif·notifset 통과. **미확인**: 실제 애플 서버·실기기 토큰·원격 주소 웹뷰에서 플러그인 접근·알림 탭 이동·TestFlight
- [x] 알림: 헤더 종 아이콘+안 읽은 개수, 알림 목록(새 견적·견적 수락/탈락·새 메시지·인증 결과), 누르면 읽음 처리 후 해당 화면으로 이동, 모두 읽음. 새 메시지 알림은 대화당 안 읽은 1건만 쌓임(마이그레이션 10). 푸시·이메일 알림은 아직
- [x] 업체 프로필: 공개 프로필 `/company/[id]`(로고·배지·소개·역량·업종·웹사이트·등록 상품/서비스·후기), 프로필 수정 `/company/edit`(기본정보·로고·업종·역량·연락처를 update_company_profile 한 번에 저장), 내 업체 탭에서 이동, 업체 이름 링크(마켓 상세·요청·견적·거래·채팅·피드). 공개 이름·소개에 연락처 입력 차단(마이그레이션 11). 거래 완료·취소(구매 업체만 완료, 양쪽 취소 가능, 되돌릴 수 없어 두 번 확인)와 후기 작성(거래 완료 후 양쪽, 별점 1~5와 선택 코멘트, 코멘트 연락처 차단), 완료·취소·후기 알림(마이그레이션 12)
- [x] 인증 신청: `/company/verification`(현재 단계, 단계별 안내, 서류 업로드(PDF·PNG·JPG, 10MB, 최대 5개, 비공개 버킷), 심사 중·반려 사유·재신청, 신청 내역), `submit_verification` 한 곳으로만 신청(Business → Advanced 순서, 레벨당 심사 중 1건, 내 폴더 서류만; 직접 insert 차단, 마이그레이션 13). 관리자 심사 화면 `/admin/verifications`(관리자만, 그 외엔 404): 심사 대기(오래된 순)·심사 완료 탭, 서류는 10분짜리 서명 링크로 열람, 승인(메모 선택)·반려(메모 필수), 새 신청 시 관리자 알림(마이그레이션 14)
- [x] 구해요 글 ↔ 견적 요청 연결: 구해요 글은 내 진행 중인 견적 요청 하나를 반드시 연결(요청당 글 1개, 마감·만료된 요청은 불가, 마이그레이션 15), 피드 카드에 요청 요약과 '견적 보내기'(작성자는 '내 요청 보기'), 견적 요청 페이지에서 '피드에 올리기' 바로가기. 팝니다 글 ↔ 상품·서비스 연결: 팝니다 글은 내 공개 중인 상품·서비스 하나를 반드시 연결(같은 상품으로 여러 번 가능, 비공개·남의 상품 불가, 마이그레이션 16), 피드 카드에 상품 요약과 '견적 요청하기'(작성자는 '내 상품 보기'), 상품 상세에서 '피드에 올리기' 바로가기. 거래 완료 시 피드 자동 게시: 구매 업체가 거래를 완료할 때 '피드에 거래 완료 글로 공유하기'(기본 선택, 해제 가능)로 구매 업체 이름의 done 글이 자동 생성(실패해도 거래 완료는 유지). 완료된 거래만, 업체당 거래 1개 글(마이그레이션 17); 판매 업체는 직접 공유 가능. 특가 글 ↔ 상품·서비스 연결: 팝니다 글과 같은 규칙(공개 중인 내 상품 필수, 마감 시각 유지, 마이그레이션 18), 피드 카드 동일, 상품 상세에 '특가 글로 올리기' 바로가기 
- [ ] 글 사진 올리기, 상품·서비스 등록과 마켓 검색, 견적 요청·보내기·수락, 거래 탭, 대화, 스토리(24시간), 그룹, 인증 신청·관리자 화면, 알림 (다음 작업)

### 알아 둘 규칙
- Next.js 16: `middleware.ts`가 아니라 `src/proxy.ts`를 쓴다. 바꾸기 전에 `node_modules/next/dist/docs/`를 먼저 읽는다.
- DB 함수는 오류를 `insufficient_credits`, `already_quoted` 같은 코드 문자열로 던진다. 화면에서는 `errors.*` 번역 키로 바꿔 보여 준다.
- 크레딧, 인증 단계, 활동 점수, 업체 가입 시기는 브라우저에서 쓸 수 없다(컬럼 권한으로 막혀 있음). 반드시 DB 함수를 거친다.
- 관리자 지정은 SQL로만: `update public.profiles set is_admin = true where id = '<user uuid>';`
- Stage 1은 한 사람이 한 업체만 가진다(`company_members_one_company_per_user`). 여러 구성원을 지원할 때 이 제약을 푼다.
- 연락처 공개 시점은 `deals` 행이 생기는 순간(견적 수락)으로 RLS에 고정되어 있다. 설정값(`contacts.reveal_on`)은 설명용이다.
