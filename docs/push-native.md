# 앱 전용 푸시 알림(아이폰) 설계

> 상태: **코드 완성(2027-01-01), 실기기 확인 전.** 결정: APNs 직접 전송, 배지 숫자 제외.
> 운영 DB에 **마이그레이션 24**(`supabase/migrations/20261231101700_native_push.sql`)를 적용해야 동작합니다(아직 적용 안 함, 적용 전 확인).
> 실제 푸시는 Apple Developer 계정, APNs 키(.p8), Mac·실기기가 있어야 확인할 수 있습니다.

## 0. 구현된 것 / 아직 안 된 것
- 구현: `device_tokens` 테이블과 등록·해제 함수(`register_device_token`, `unregister_device_token`), 발송 함수 확장(`claim_notification_deliveries`에 `devices`), `src/lib/notify/apns.ts`(JWT 서명, HTTP/2 전송, 샌드박스/운영 서버 자동 판별), `dispatch.ts`, 웹의 알림 설정 화면(앱 안에서는 애플 푸시로 동작), 알림 누르면 해당 화면 이동(`NativePushBridge`), 로그아웃 시 토큰 삭제(`SignOutForm`), 앱 쪽(플러그인 `@capacitor/push-notifications`, `AppDelegate.swift`, `App.entitlements`, 포그라운드 표시 설정), 개인정보 처리방침 문구.
- 모의 환경에서 확인: DB 규칙(로컬 Postgres), APNs 요청(모의 서버: 헤더·JWT 서명 검증·본문·410/BadDeviceToken/500 처리), 앱 안 웹 동작(가짜 Capacitor).
- **미확인**: 실제 애플 서버 수신, 실제 폰의 토큰 발급, 웹뷰 안에서 `window.Capacitor.Plugins.PushNotifications` 접근(원격 주소 로드 방식), 알림 탭 이동, TestFlight(운영) 환경.
- 남은 것: Apple 계정·키 발급, `APNS_*` 환경 변수 저장(Vercel), 마이그레이션 24 적용, 실기기 테스트, 앱스토어 App Privacy 표에 "기기 토큰" 기재.



## 1. 왜 필요한가
- 지금 푸시는 **웹 푸시**(브라우저/홈 화면에 추가한 웹앱)입니다. 서버가 구독 정보(`push_subscriptions`)로 `web-push`를 보냅니다.
- 아이폰 앱(Capacitor)은 **앱 안의 웹뷰**라서 웹 푸시를 받지 못합니다. 아이폰 앱은 애플 푸시(APNs)로 따로 받아야 합니다.
- 안드로이드 앱(TWA)은 실제 크롬으로 열리므로 **지금 웹 푸시가 그대로 동작**합니다(추가 작업 없음).
- 심사(애플 4.2)에서 "웹을 그냥 감쌌다"는 거절을 피하는 데도 가장 도움이 됩니다.

## 2. 전체 흐름
```
[아이폰 앱] 로그인 → "알림 켜기" → 애플에 등록 요청 → 기기 토큰 받음
   → 웹 화면(서버 액션)이 토큰을 우리 서버에 저장 (device_tokens)
[서버] 알림 발생 → dispatch(기존) → 웹 푸시 + (새로) 애플 푸시 전송(APNs)
[아이폰] 알림 표시 → 누르면 앱이 열리고 해당 화면(url)으로 이동
```
- 화면은 웹이므로 **웹 코드가 앱 여부를 감지**해 분기합니다: `window.Capacitor?.isNativePlatform()`이면 네이티브 등록, 아니면 기존 웹 푸시. (플러그인은 앱이 웹에 주입하므로 웹 쪽에 패키지를 설치하지 않고 `window.Capacitor.Plugins.PushNotifications`를 씁니다. 웹 빌드·Vercel은 영향 없음.)

## 3. 바뀌는 곳
| 영역 | 내용 |
|---|---|
| 앱(`ios-app/`) | `@capacitor/push-notifications` 추가, Xcode에서 Push Notifications 기능 켜기(권한 파일 `aps-environment`), `AppDelegate.swift`에 토큰 전달 코드(Capacitor 템플릿에 포함) |
| 웹 | `push-setup.tsx`에 네이티브 분기, 토큰 저장/삭제 서버 액션, 알림 눌렀을 때 이동(`pushNotificationActionPerformed` → `url`), 로그아웃 시 토큰 삭제 |
| DB (**마이그레이션 24, 운영 DB 변경 → 실행 전 확인**) | 새 테이블 `device_tokens` + `claim_notification_deliveries()`가 기기 목록도 돌려주도록 함수 교체 |
| 서버 | `src/lib/notify/apns.ts`(APNs 전송), `dispatch.ts`에서 웹 푸시 옆에 호출 |
| 환경 변수 (**비밀 값, 채팅에 붙여 넣지 않고 Vercel에 직접 저장**) | `APNS_KEY_ID`, `APNS_TEAM_ID`, `APNS_BUNDLE_ID`, `APNS_PRIVATE_KEY`(.p8 내용) |
| 문서·정책 | 개인정보 처리방침에 "기기 푸시 토큰 저장" 추가, 앱스토어 App Privacy 표에 기재 |

## 4. DB 설계 (마이그레이션 24 초안)
```sql
create table public.device_tokens (
  id          bigint generated always as identity primary key,
  user_id     uuid not null references auth.users (id) on delete cascade,  -- 계정 삭제 시 함께 삭제
  platform    text not null check (platform = 'ios'),
  token       text not null check (char_length(token) between 32 and 200),
  environment text not null check (environment in ('sandbox', 'production')),
  created_at  timestamptz not null default now(),
  unique (platform, token)
);
alter table public.device_tokens enable row level security;
-- 본인 것만 읽기/넣기/지우기 (push_subscriptions와 같은 방식), 열 단위 권한
```
- **같은 기기에서 다른 계정으로 로그인**하면 토큰이 새 계정으로 옮겨가야 하므로, 저장은 "있으면 주인을 바꿈"(서버 함수 `register_device_token`, SECURITY DEFINER, `search_path=''`)으로 합니다. 옛 계정에는 더 이상 알림이 가지 않습니다.
- `environment`: Xcode로 직접 실행한 앱은 **sandbox**, TestFlight·앱스토어는 **production** 토큰이라 서로 다른 서버로 보내야 합니다. 앱이 빌드 종류를 알려 줍니다.
- 알림 설정(`notification_preferences.push_enabled`)은 웹 푸시와 **공용**: 끄면 두 채널 모두 멈춥니다.

## 5. 전송 방식: APNs 직접 (권장)
- 애플 서버에 HTTP/2로 직접 보냅니다. 인증은 애플이 주는 **인증 키(.p8)로 서명한 JWT**(ES256)이며, 프로젝트에 있는 Node 기본 기능(`http2`, `crypto`)만으로 가능해 **새 패키지가 필요 없습니다.**
- 대안 FCM(구글)은 아이폰 푸시도 대신 보내 주지만 계정·설정이 하나 더 늘고, 안드로이드는 이미 웹 푸시로 충분해 이득이 작습니다. **안드로이드를 네이티브 앱으로 바꿀 때**만 검토.
- 본문: 웹 푸시와 같은 문구(`notifications.*` 번역), 제목은 앱 이름. 민감한 내용(거래 금액 등)은 넣지 않음.
- 실패 처리: 애플이 `BadDeviceToken`/`Unregistered`(410)를 주면 그 토큰을 삭제(웹 푸시와 동일한 정리 방식). 그 외 실패는 기존처럼 재시도 없음.
- 선택: 앱 아이콘 배지 숫자(안 읽은 알림 수). 넣으려면 발송 시 안 읽은 수를 세는 쿼리 1개 추가.

## 6. 결정된 것 (사용자 선택: 전부 권장안)
1. **APNs 직접 vs FCM** → 권장: APNs 직접.
2. **배지 숫자**(아이콘에 안 읽은 알림 수)를 넣을지 → 권장: 1차에는 제외, 나중에 추가.
3. **구현 시점**: Apple Developer 계정이 없어도 코드·자동 테스트는 먼저 만들 수 있지만, **실제 기기 전달은 계정·키·Mac이 있어야 확인** 가능합니다. 권장: 계정 신청을 먼저 하고, 코드는 지금 만들어 두기.

## 7. 확인 방법 (구현 시)
- 자동(Claude 환경): 토큰 서명(JWT) 형식, 요청 본문, 오류 코드별 정리, 계정 전환 시 토큰 이동, RLS(남의 토큰 못 봄·못 지움), 웹 분기(앱/브라우저)를 모의 서버로 검사.
- 수동(사용자): Xcode로 실기기에서 ① 권한 허용 ② 서버가 보낸 알림 수신 ③ 눌렀을 때 해당 화면으로 이동 ④ 로그아웃 후 수신 안 됨 ⑤ TestFlight(production)에서도 수신. 시뮬레이터는 푸시 수신이 제한적이라 **실기기 필요**.

## 8. 사용자가 준비할 것
0. 마이그레이션 24를 Supabase SQL Editor에 붙여 넣어 실행(파일: `supabase/migrations/20261231101700_native_push.sql`, 기존 발송 함수를 바꾸는 운영 DB 변경이므로 Claude가 실행 전에 한 번 더 확인을 받습니다)
1. Apple Developer Program 가입($99/년)
2. 가입 후: developer.apple.com → Keys → APNs 사용 키(.p8) 생성, 키 ID·팀 ID 확인 (.p8은 한 번만 내려받을 수 있으니 안전한 곳에 백업, 채팅에 붙여 넣지 않기)
3. 위 값을 Vercel `bizon` 프로젝트 환경 변수에 직접 저장: `APNS_KEY_ID`, `APNS_TEAM_ID`, `APNS_BUNDLE_ID`(= 번들 ID, 지금 임시값 `com.bizon.app`), `APNS_PRIVATE_KEY`(.p8 파일 내용, 줄바꿈은 `\n`로 써도 됨)
4. Mac에서 `cd ios-app && npm install && npx cap sync ios` → Xcode에서 Signing & Capabilities → **+ Capability → Push Notifications** 확인(권한 파일은 저장소에 이미 있음) → 실기기에서 실행
5. 앱에서 로그인 → 알림 설정 → "이 기기에서 푸시 켜기" → 다른 기기에서 알림이 생기게 해서 수신 확인
