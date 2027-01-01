# 아이폰 앱 (Capacitor) 만들기

웹앱을 그대로 감싼 아이폰 앱입니다. 안드로이드(`docs/android.md`)와 같은 방식이지만 **빌드는 반드시 Mac(Xcode)에서** 해야 합니다.
화면은 모두 웹(Vercel)에서 오고(`server.url`), 앱 안에는 웹 복사본이 없습니다. 웹을 고치면 앱을 다시 올리지 않아도 반영됩니다.

> 이 폴더는 Claude가 리눅스 환경에서 만든 **뼈대**입니다. Xcode가 없어서 **빌드·실행은 한 번도 해 보지 못했습니다.**

## 1. 꼭 알아야 할 위험: 애플 심사 4.2 ("웹사이트를 그냥 감싼 앱" 거절)
애플은 웹사이트를 그대로 넣은 앱을 거절할 수 있습니다(가이드라인 4.2, 최소 기능). 이 앱은 로그인·피드·채팅·알림·후기 등 **앱다운 기능이 많은 서비스**라 통과하는 경우도 많지만 보장은 없습니다. 통과 확률을 높이는 순서:
1. **네이티브 푸시 알림**(APNs): 아이폰 앱 안의 웹뷰에서는 웹 푸시가 동작하지 않습니다. 지금 서버의 푸시(`web-push`)는 **아이폰 앱에 닿지 않습니다.** 앱 전용 푸시를 붙이는 것이 가장 효과적이고, 사용성에도 필수입니다(아래 5번).
2. 네이티브 기능 몇 가지(공유, 사진 고르기, 햅틱 등)를 Capacitor 플러그인으로 추가.
3. 심사 메모에 "실제 사업자 간 거래 서비스이며 시험 계정은 ...입니다"를 적고 시험 계정 제공.
4. 거절되면 사유를 보고 보완 후 재제출(흔한 일).

## 2. 이 폴더가 하는 일
- `ios-app/capacitor.config.ts`: 앱 이름·번들 ID·불러올 주소(`server.url`)·`appendUserAgent: "BizonApp"`. 모두 **임시값**(번들 ID `com.bizon.app`, 주소 `bizon-mu.vercel.app`). 번들 ID는 앱스토어 등록 뒤에는 바꿀 수 없으니 앱 이름·도메인을 정한 뒤 확정.
- `ios-app/ios/`: 생성된 Xcode 프로젝트(저장소에 포함). 아이콘(1024, 투명 없음)과 시작 화면 이미지는 `node scripts/generate-icons.mjs`가 같이 만듭니다(최종 로고 나오면 다시 실행).
- `ios-app/www/index.html`: 사이트에 접속하지 못할 때 보이는 안내 화면.
- `Info.plist`: 세로 고정, 암호화 수출 질문 `ITSAppUsesNonExemptEncryption=false`(HTTPS 같은 표준 암호화만 쓰므로. 다르게 쓰면 바꿀 것).
- **웹 쪽 변경**: 아이폰 앱(사용자 에이전트에 `BizonApp`)에서는 로그인·가입 화면의 **구글 로그인 버튼을 숨깁니다**(`src/lib/native-app.ts`). 이유: 구글은 앱 내장 웹뷰 로그인을 막고(`disallowed_useragent`), 애플은 제3자 로그인을 쓰면 동등한 대안을 요구합니다(4.8). 이메일·비밀번호 로그인만 남깁니다. 나중에 Apple로 로그인을 붙이면 그때 구글도 함께 다시 검토.

## 3. 사용자가 할 일 (Mac 필요)
1. **Apple Developer Program 가입**($99/년, 업체 인증에 시간이 걸릴 수 있음) — 지금 신청 권장.
2. Mac에 Xcode(Capacitor 7은 Xcode 16 이상), CocoaPods(`sudo gem install cocoapods` 또는 brew), Node.js 설치.
3. 터미널:
   ```bash
   cd ios-app
   npm install
   npx cap sync ios     # 설정을 Xcode 프로젝트에 반영하고 pod install
   npx cap open ios     # Xcode가 열림
   ```
4. Xcode에서 App 타깃 → Signing & Capabilities → Team 선택(Apple 계정), 번들 ID 확인.
5. 아이폰을 연결해 실행(▶) → 로그인·피드·채팅 확인 → 아래 4번 체크.
6. 앱스토어 제출: Product → Archive → Distribute → App Store Connect. TestFlight로 베타 테스터 초대(앱스토어 제출 전 베타에 사용 가능).

## 4. 처음 실행했을 때 확인할 것 (Claude가 못 본 것)
- [ ] 화면 위아래가 노치·홈 바에 가리지 않는지(`contentInset: always`로 설정했지만 실제 확인 필요)
- [ ] 이메일 가입·로그인, 로그인 상태 유지(쿠키가 앱을 껐다 켜도 남는지)
- [ ] 이미지 업로드(사진 고르기), 외부 링크가 어디서 열리는지
- [ ] 시작 화면 → 사이트 로딩 흐름, 인터넷 없을 때 안내 화면
- [ ] 뒤로 가기(아이폰은 가장자리 밀기 제스처): `allowsBackForwardNavigationGestures` 설정이 필요할 수 있음
- [ ] 한국어/영어 전환

## 5. 푸시 알림(앱 전용, 아직 없음)
- 필요한 것: `@capacitor/push-notifications`, Apple Developer 계정의 APNs 인증 키(.p8), 서버에 기기 토큰 저장 테이블과 발송 코드(현재는 웹 푸시 구독만 저장).
- 새 DB 테이블과 서버 비밀 값이 필요해 **운영 DB 변경·비밀 값 입력 확인이 필요한 별도 작업**입니다. 원하시면 다음 단계로 설계부터 제안합니다.

## 6. 앱스토어 제출 전 체크
- [ ] 개발자 계정, 번들 ID·앱 이름·도메인 확정(`capacitor.config.ts`, `Info.plist`의 표시 이름 `CFBundleDisplayName`)
- [ ] 앱 아이콘 최종본, 스크린샷(6.7인치·6.5인치 등 기기 크기별), 설명(영어·한국어), 키워드, 지원 URL, 개인정보처리방침 URL(`/privacy`)
- [ ] App Privacy(데이터 수집 항목 표): 이메일·이름·업체 정보·사진·오류 로그 등을 실제 동작에 맞게 기재
- [ ] **계정 삭제**(5.1.1(v)): 앱 안에 있음(`/account/delete`) — 심사 메모에 위치 안내
- [ ] **사용자 생성 콘텐츠**(1.2): 약관 동의, 신고, 차단, 운영자 조치, 연락처 공개 — 구현되어 있음. 신고 처리 담당·연락처를 메모에 적기
- [ ] 약관·방침 법률 검토 완료(`config/legal.ts` 자리표시자 채우기)
- [ ] 시험 계정 2개(판매자·구매자) 준비 — 심사관이 쓸 수 있게
- [ ] 연령 등급 설문, 수출 규정(암호화) 질문 답변
