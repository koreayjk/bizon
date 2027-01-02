# 스토어 제출 자료 초안 (앱스토어·구글 플레이)

> 상태: **초안(2027-01-02)**. 앱 이름이 정해지지 않아 `Bizon`은 자리표시자입니다. 이름이 정해지면 `[이름]`을 전부 바꾸세요.
> 제출 직전에 **연락처 이메일·웹사이트 주소·개인정보/약관 주소**를 채우고, 변호사 검토가 끝난 처리방침과 아래 표가 일치하는지 확인합니다.
> 글자 수 제한은 2027년 1월 기준으로 알려진 값입니다. 제출 화면에서 다시 확인하세요.

## 0. 자리표시자 (제출 전에 채우기)
| 항목 | 값 |
|---|---|
| 앱 이름 | `[이름]` (앱스토어 30자, 플레이 30자 이내) |
| 지원 이메일 | `config/legal.ts`의 `contactEmail`과 같게 |
| 웹사이트 | 배포 주소 (지금 `https://bizon-mu.vercel.app`, 정식 도메인이 생기면 교체) |
| 개인정보 처리방침 주소 | `<웹사이트>/en/privacy` (한국어 `/ko/privacy`) |
| 이용약관 주소 | `<웹사이트>/en/terms` |
| 번들 ID / 패키지명 | `com.bizon.app` (임시, 등록 뒤에는 바꿀 수 없음) |

## 1. 한 줄 정의
사업자끼리 찾고, 견적을 주고받고, 거래하는 **비즈니스 네트워크 + 마켓**. 업체 프로필, 피드, 견적 요청·수락, 채팅, 후기, 인증 배지를 한 곳에서 씁니다. 결제는 앱 안에서 하지 않습니다.

## 2. 앱스토어 (iOS)

### 이름 / 부제 (각 30자 이내)
- 이름: `[이름]`
- 부제(영어): `Find partners. Get quotes.` (26자)
- 부제(한국어): `거래처 찾기, 견적, 채팅` (13자)

### 홍보 문구 (170자 이내, 심사 없이 수정 가능)
- 영어: `Meet verified businesses, post what you sell or need, and get quotes in one place. Chat with partners and build a trusted track record.`
- 한국어: `검증된 사업자를 만나고, 팔 것과 필요한 것을 올리고, 견적을 한 곳에서 받아 보세요. 채팅과 후기로 믿을 수 있는 거래 이력을 쌓습니다.`

### 키워드 (영어 100자 이내, 쉼표 뒤 공백 없이)
`b2b,business,network,marketplace,quote,rfq,supplier,buyer,trade,sourcing,directory,wholesale,partner`
(한국어 로케일용, 100자 이내): `사업자,거래처,견적,도매,무역,소싱,구매,판매,기업,명부,비즈니스,네트워크`
> 앱 이름·부제에 이미 들어간 단어는 키워드에 중복해서 넣지 않습니다.

### 설명 (영어, 4000자 이내)
```
[이름] is a business network and marketplace. Companies find each other, share what they sell or need, and turn a request into a deal.

WHAT YOU CAN DO
• Create a company profile with your products, services and reviews
• Browse the directory and find businesses by country, industry and role
• Post what you sell, what you need, and limited-time deals — with photos
• Send a request for quotation and compare the quotes you receive
• Accept a quote, chat with the other company in real time, and mark the deal as done
• Leave and receive reviews after a completed deal
• Apply for a verification badge so partners know you are a real business
• Get notified about quotes, messages and reviews

BUILT FOR TRUST
• Verified-business badges reviewed by our team
• Reviews only after a completed deal
• Report and block tools, and a team that reviews reports
• Contact details (phone numbers, e-mail) are not allowed in public posts, so conversations stay in the app

YOUR DATA
• Delete your account and data from the app at any time
• No ads and no tracking

[이름] is free to use during the beta.
```

### 설명 (한국어)
```
[이름]은(는) 사업자를 위한 비즈니스 네트워크이자 마켓입니다. 서로를 찾고, 팔 것과 필요한 것을 알리고, 견적 요청을 거래로 이어 가세요.

할 수 있는 일
• 상품·서비스와 후기가 담긴 업체 프로필 만들기
• 명부에서 국가·업종·역할별로 거래처 찾기
• 팝니다·구해요·특가 글을 사진과 함께 올리기
• 견적 요청을 보내고 받은 견적 비교하기
• 견적 수락 후 상대 업체와 실시간 채팅, 거래 완료 처리
• 거래 완료 뒤 서로에게 후기 남기기
• 인증 배지를 신청해 실제 사업체임을 알리기
• 견적·메시지·후기 알림 받기

믿을 수 있는 거래를 위해
• 운영팀이 심사하는 인증 배지
• 거래를 마친 뒤에만 쓸 수 있는 후기
• 신고·차단 기능과 신고를 검토하는 운영팀
• 공개 글에는 전화번호·이메일을 쓸 수 없어 대화가 앱 안에서 이루어집니다

내 정보
• 앱에서 언제든 계정과 데이터를 삭제할 수 있습니다
• 광고와 추적이 없습니다

베타 기간에는 무료로 사용할 수 있습니다.
```

### "새로운 기능" (첫 버전)
- 영어: `First release.` / 한국어: `첫 출시입니다.`

### 카테고리 / 연령 등급 / 가격
- 카테고리: 주: **Business**, 보조: **Productivity** 또는 **Shopping** (보조는 선택)
- 가격: 무료, 앱 내 구입 없음
- **연령 등급 설문**: 이용자 생성 콘텐츠(글·댓글·채팅)가 있으므로 "사용자 생성 콘텐츠"에 **예**. 폭력·성적 내용·도박·약물·공포는 아니오. 웹 접근 제한 없음(외부 사이트 링크는 없음). 신고·차단·약관 동의를 갖췄다고 밝힐 수 있음.
- 배포 대상 연령: **18세 이상**을 권장(사업자 대상). 어린이 대상 카테고리는 선택하지 않음.

### App Privacy (개인정보 "영양성분표") — 수집 항목
앱스토어는 항목별로 "수집 여부 / 사용자에게 연결 / 추적 여부 / 목적"을 묻습니다. 모든 항목에서 **추적(Tracking)에 사용 = 아니오**, 제3자 광고 없음, 분석 SDK 없음.

| 분류 | 항목 | 수집 | 사용자에게 연결 | 목적 |
|---|---|---|---|---|
| 연락처 정보 | 이메일 주소 | 예 | 예 | 앱 기능(로그인), 알림 발송 |
| 연락처 정보 | 이름 | 예 | 예 | 앱 기능(프로필) |
| 사용자 콘텐츠 | 사진·동영상(글·상품 사진, 로고) | 예 | 예 | 앱 기능 |
| 사용자 콘텐츠 | 고객 지원/기타 콘텐츠(글, 댓글, 채팅 메시지, 견적, 후기, 인증 서류) | 예 | 예 | 앱 기능 |
| 식별자 | 사용자 ID | 예 | 예 | 앱 기능 |
| 식별자 | 기기 ID(푸시 토큰) | 예 | 예 | 앱 기능(푸시 알림) |
| 진단 | 충돌 데이터·성능 데이터 | 예(오류 보고) | 예(로그인한 경우 계정 ID) | 앱 기능 유지·오류 수정 |
| 위치 / 연락처 목록 / 건강 / 금융 / 검색 기록 / 브라우징 기록 / 구매 | — | **아니오** | — | — |

> 결제가 들어오면(출시 이후) "구매"·"결제 정보" 항목을 다시 봐야 합니다.
> 서버 로그(IP 주소 등)는 호스팅 업체가 보안을 위해 보관합니다. 처리방침에 이미 적혀 있고, 앱이 자체 분석에 쓰지 않습니다.

### 심사 메모 (App Review Information)
```
[이름] is a business-to-business network. Accounts are created with e-mail and password (Google sign-in is hidden inside the iOS app).

Demo account (a company profile with sample posts, listings and a quote request is prepared):
  E-mail:    [demo e-mail — to be created before submission]
  Password:  [demo password — give it only in the App Store Connect field]

How to see the main features:
1. Home: the feed of posts from companies.
2. Directory / Market: browse companies and listings.
3. Deals tab → New request: send a request for quotation; the same tab lists the requests and the quotes received.
4. Deals → a deal → Chat: real-time chat between the two companies.
5. Notifications → settings: turn on push on this device.
6. Company tab → Delete account: deletes the account and its data (Guideline 5.1.1(v)).

User-generated content (Guideline 1.2): every post, comment, listing and company has a Report action; companies can be blocked; reports go to an administrator review list; terms of service are shown at sign-up; contact details in public text are rejected.

Not included in this version: payments, in-app purchases, advertising, tracking.
```
> 제출 전에 **실제 시험 계정**을 만들어 넣고(비밀번호는 App Store Connect 칸에만), 시험 계정이 로그인되는지 직접 확인하세요.
> 4.2(웹 감싼 앱) 위험과 보완책은 `docs/ios.md` 1번 참고. 심사 메모에 "네이티브 푸시 알림 사용"을 적으면 도움이 됩니다.

### 스크린샷
- 필수 크기(2027년 기준): 6.9인치(1320×2868) 또는 6.5인치(1284×2778) 세트 중 최소 하나, 3~10장. 정확한 요구 크기는 App Store Connect에서 확인.
- 권장 6장: ① 피드 ② 명부 ③ 견적 요청 ④ 받은 견적 비교 ⑤ 채팅 ⑥ 업체 프로필·인증 배지.
- 실제 화면 캡처 + 한 줄 문구(영어·한국어). 개인 정보가 아닌 **모의 데이터**만 쓰세요.
- **초안 만들어 둠(2027-01-02)**: 모의 데이터 화면 6종(피드·명부·마켓·받은 견적·채팅·업체 프로필) × 영어·한국어 × 3가지 크기(아이폰 6.9인치 1320×2868, 6.5인치 1284×2778, 안드로이드 1080×2160)를 원본과 문구를 얹은 버전으로 만들었습니다. 저장소에는 넣지 않았습니다(이름이 자리표시자 `Bizon`이고 모의 이름·영어 채팅 문구가 보이기 때문).
- **다시 찍어야 하는 때**: 앱 이름 확정 후, 또는 실서버에 보기 좋은 시험 데이터를 넣은 뒤. 실서버에서는 채팅 화면에 한국어 대화를 넣어 한국어 세트를 맞추세요.
- 안드로이드 기능 그래픽(1024×500)과 아이콘(512×512)은 아직 없습니다. 아이콘은 `public/icons/icon-512.png`를 쓸 수 있고, 최종 로고 후 다시 만듭니다.

## 3. 구글 플레이 (Android)

### 제목 (30자 이내) / 짧은 설명 (80자 이내)
- 제목: `[이름]`
- 짧은 설명(영어): `Find business partners, get quotes and chat — a network for companies.` (70자)
- 짧은 설명(한국어): `거래처를 찾고 견적을 받고 채팅하는 사업자용 네트워크` (28자)

### 자세한 설명 (4000자 이내)
위 **앱스토어 설명(영어/한국어)을 그대로** 사용합니다.

### 카테고리 / 태그 / 연락처
- 앱 카테고리: **비즈니스**. 태그: 비즈니스·네트워킹 관련 중 2~3개 선택.
- 연락처: 이메일(필수), 웹사이트, 개인정보처리방침 URL(필수).

### 콘텐츠 등급(IARC 설문)
- 카테고리: 소셜/커뮤니케이션 유형에 해당("사용자 간 상호작용, 사용자 생성 콘텐츠" 예).
- 폭력·성적 내용·도박·약물·욕설 콘텐츠: 앱 자체는 아니오(이용자 글은 신고·차단으로 관리한다고 답변).
- 위치 공유: 아니오. 디지털 상품 구매: 아니오.

### 데이터 보안(Data safety) 양식
| 데이터 유형 | 수집 | 공유 | 필수/선택 | 목적 |
|---|---|---|---|---|
| 이름 | 예 | 아니오 | 필수 | 앱 기능, 계정 관리 |
| 이메일 주소 | 예 | 아니오 | 필수 | 앱 기능, 계정 관리, 커뮤니케이션 |
| 사용자 ID | 예 | 아니오 | 필수 | 앱 기능 |
| 사진 | 예 | 아니오 | 선택 | 앱 기능 |
| 메시지(앱 내 채팅) | 예 | 아니오 | 선택 | 앱 기능 |
| 기타 사용자 콘텐츠(글·견적·후기·인증 서류) | 예 | 아니오 | 선택 | 앱 기능 |
| 기기 또는 기타 ID(푸시) | 예 | 아니오 | 선택 | 앱 기능 |
| 앱 정보 및 성능(오류 보고) | 예 | 아니오 | 필수 | 분석이 아닌 앱 안정성 |
| 위치·연락처·금융 정보·건강 | 아니오 | — | — | — |

- "전송 중 암호화": **예**(HTTPS). "데이터 삭제 요청 방법": 앱 안 계정 삭제(+ 웹 삭제 안내 주소 필요: 처리방침 안의 삭제 항목 주소를 기재).
- 처리 위탁(서비스 제공자, 공유로 보지 않음): Supabase, Vercel, Resend(이메일). 공유 여부 판단은 변호사 검토 때 같이 확인.

### 기타 양식
- **앱 액세스**: 로그인이 필요한 앱이므로 심사용 시험 계정 정보를 넣습니다(앱스토어와 같은 계정).
- **광고**: 없음. **대상 연령**: 18세 이상.
- **정부 앱 / 금융 기능 / 건강 앱**: 모두 아니오.
- **비공개 테스트 요건(신규 개인 개발자 계정)**: 새 개인 계정은 출시 전 **12명 이상이 14일 연속** 비공개 테스트에 참여해야 할 수 있습니다(정책은 바뀔 수 있으니 콘솔에서 확인). `docs/beta.md`의 테스터 12명 모집(1/18)과 연결됩니다.
- **그래픽**: 앱 아이콘 512×512, 기능 그래픽 1024×500, 휴대폰 스크린샷 최소 2장(권장 6장, 같은 6장 사용).

## 4. 이름 확정 후 할 일 체크
- [ ] `config/brand.ts` 이름 변경 → 웹·아이콘·안내 문구 자동 반영 확인
- [ ] `ios-app/capacitor.config.ts` `appName`, `android/twa-manifest.json` `name`·`launcherName`
- [ ] 위 표의 `[이름]`, 이메일, 주소 채우기
- [ ] 상표·도메인 중복 확인(앱스토어·플레이·특허청 키프리스)
- [ ] 스크린샷에 이름이 보이는 화면은 이름 확정 후 다시 촬영
