# 실서버 연결 점검표 (키를 넣은 날 하는 순서)

목적: `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`를 Vercel에 넣고 재배포한 뒤, **가짜 서버(모의)로만 확인했던 것들을 진짜 서버에서 확인**합니다.
자동으로 볼 수 있는 부분은 스크립트가, 로그인이 필요한 부분은 아래 표를 보며 손으로 확인합니다.

## 0. 준비 (사용자)
1. Vercel IM팀 `bizon` → Settings → Environment Variables: `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (Production, Preview). 채팅에 붙여 넣지 않기.
2. Supabase → Authentication → URL Configuration: Site URL `https://bizon-mu.vercel.app`, Redirect URLs `https://bizon-mu.vercel.app/**`.
3. Claude에게 "키 저장했어"라고 알리기 → Claude가 재배포하고 상태를 확인합니다.

## 1. 자동 점검 (Claude가 실행, 쓰기 없음)
```bash
npm run check:live -- https://bizon-mu.vercel.app
```
- 기대 결과: `FAIL` 없음. 키를 넣은 뒤에는 "Supabase keys are missing" WARN이 사라지고 "signed-out visitors are sent from /en/home to the login page"가 ok로 바뀝니다.
- 남는 WARN은 정상입니다: assetlinks(안드로이드 지문 전), CRON_SECRET(이메일·푸시 발송 설정 전).

## 2. 손으로 확인 (폰 브라우저 또는 PC, 시험 계정 2개 권장: 업체 A, 업체 B)
| # | 할 일 | 기대 | 확인 |
|---|---|---|---|
| 1 | `/en/signup`으로 A 가입 | 인증 메일 도착(SMTP 설정 전에는 시간당 발송 한도가 낮음) → 링크 → 업체 등록 화면 | ☐ |
| 2 | 업체 등록(국가·업종·로고) | 프로필이 보이고 로고가 표시됨(`company-logos` 버킷) | ☐ |
| 3 | 관리자 지정 SQL 실행(`docs/beta.md`) 후 `/en/admin/errors` 접속 | 관리자만 열림, 일반 계정은 거부 | ☐ |
| 4 | 상품 올리기 + 사진 1장 | 사진이 보임(`product-images` 버킷) | ☐ |
| 5 | 피드 글 + 사진 4장 | 글과 사진이 보이고 5장째는 막힘 | ☐ |
| 6 | B 가입 → A의 글에 "관심 있어요", 댓글 | A에게 알림(벨), 전화번호 쓰면 거부됨 | ☐ |
| 7 | B가 견적 요청 → A가 견적 제출 → B가 수락 | 거래 생성, 양쪽 알림 | ☐ |
| 8 | 거래 채팅: 한 화면은 A, 다른 화면은 B | **새로고침 없이** 메시지가 실시간으로 나타남(Realtime) | ☐ |
| 9 | 거래 완료 → 후기 작성 | 평점 반영, 피드에 자동 게시 | ☐ |
| 10 | 인증 신청(서류 업로드) → 관리자 심사 | 서류는 신청자·관리자만 열림(`verification-docs` 비공개), 승인 시 배지 | ☐ |
| 11 | 글 신고 → 관리자 신고 목록 | 신고 접수, 관리자에게 알림, 차단하면 상대 글이 사라짐 | ☐ |
| 12 | 알림 설정 → 이 기기에서 푸시 켜기(브라우저) | 권한 허용 후 "켜짐"(CRON·VAPID 설정 전이면 "준비 중") | ☐ |
| 13 | 계정 삭제(시험 계정) | 업체·글·파일 삭제, 다시 로그인 불가 | ☐ |
| 14 | 폰 브라우저에서 "홈 화면에 추가" | 주소창 없이 열림, 아이콘 정상 | ☐ |
| 15 | 한국어 `/ko` 같은 흐름 한 번 | 문구가 깨지지 않음 | ☐ |

## 3. 자주 나올 문제
| 증상 | 원인 | 해결 |
|---|---|---|
| 로그인 후 "not configured" | 키 누락 또는 재배포 안 함 | 키 저장 후 재배포 |
| 가입 메일이 안 옴 | Supabase 기본 메일 한도(시간당 몇 통) | 사용자 지정 SMTP(Resend) 설정 |
| 메일 링크가 localhost로 감 | Auth URL Configuration 미설정 | 위 0-2 |
| 사진 올리기 실패 | 버킷이 없거나 공개 설정이 다름 | `select id, public from storage.buckets order by id;` 결과를 Claude에게 |
| 채팅이 실시간이 아님 | Realtime이 `messages` 테이블에서 꺼짐 | Supabase → Database → Replication에서 확인, Claude에게 SQL 요청 |
| 관리자 화면이 안 열림 | `is_admin` 미지정 | `docs/beta.md`의 SQL |
| 인증 서류가 안 보임 | 비공개 버킷 정책 | 정상(본인·관리자만). 관리자 계정인지 확인 |

## 4. 결과 기록
점검 후 **실패한 항목과 화면 캡처**를 Claude에게 주세요. 고치고 같은 표를 다시 돌립니다. 모두 통과하면 `CLAUDE.md` §13의 "실서버 확인" 항목을 완료로 바꿉니다.
