# 안드로이드 앱 (TWA) 만들기

웹앱을 그대로 감싼 안드로이드 앱(Trusted Web Activity)입니다. 화면은 모두 웹(Vercel)에서 오고, 앱은 껍데기입니다.
웹을 고치면 앱 업데이트 없이 바로 반영됩니다(권한·아이콘·이름·패키지 ID를 바꿀 때만 새 앱을 올립니다).

## 1. 정해야 하는 것 (바꾸면 큰일 나는 순서)
| 항목 | 지금 값 | 메모 |
|---|---|---|
| 패키지 ID | `com.bizon.app` (**임시**) | 구글 플레이에 올린 뒤에는 **절대 못 바꿈**. 가진 도메인을 거꾸로 쓰는 것이 관례(예: 도메인이 `mycompany.com`이면 `com.mycompany.bizon`). 앱 이름·도메인을 정한 뒤 확정 |
| 사이트 주소(host) | `bizon-mu.vercel.app` (**임시**) | 정식 도메인을 연결하면 `android/twa-manifest.json`의 `host`, `iconUrl`, `maskableIconUrl`, `webManifestUrl`, `fullScopeUrl`을 바꾸고 앱을 다시 만든다 |
| 앱 이름 | `Bizon` (**임시**) | `config/brand.ts`(웹)와 `android/twa-manifest.json`의 `name`, `launcherName`(앱) 두 곳 |
| 서명 키 | 아직 없음 | 아래 3번. **잃어버리면 앱을 갱신할 수 없으니 반드시 백업** |

패키지 ID는 `config/android.ts`와 `android/twa-manifest.json` 두 곳에 같은 값이 있어야 합니다. `npm run check:android`가 둘이 같은지 확인합니다.

## 2. 구조
- `android/twa-manifest.json`: 앱 설정 원본(이름, 주소, 색, 아이콘, 버전). 이것만 저장소에 둡니다.
- 나머지 안드로이드 프로젝트 파일(`app/`, `gradle*` 등)은 도구가 다시 만들어 주므로 `.gitignore`에 있습니다.
- `/.well-known/assetlinks.json`(웹): 사이트와 앱이 같은 주인임을 안드로이드에 알리는 파일. `config/android.ts`의 `sha256Fingerprints`로 만들어집니다. 비어 있으면 `[]`이고, 이 상태에서는 앱 위에 **주소창이 보입니다**(완전한 앱 화면이 아님).
- 푸시 알림: 웹 푸시가 그대로 동작합니다(`enableNotifications: true`, 크롬의 알림 권한 사용).

## 3. 서명 키와 지문 (사용자가 직접)
구글 플레이는 "Play 앱 서명"을 쓰는 것이 기본입니다: 구글이 최종 서명 키를 보관하고, 우리는 **업로드 키**만 관리합니다.

1. 업로드 키 만들기 (본인 PC, 비밀번호는 안전한 곳에 저장. 채팅에 붙여 넣지 않기):
   ```bash
   keytool -genkeypair -alias bizon-upload -keyalg RSA -keysize 2048 -validity 10000 -keystore bizon-upload.keystore
   ```
2. `bizon-upload.keystore` 파일과 비밀번호를 **백업**(저장소에 올리지 않음. `.gitignore`가 막아 줍니다).
3. 앱을 구글 플레이 콘솔에 올린 뒤 **설정 → 앱 무결성(앱 서명)**에서 "앱 서명 키 인증서"의 **SHA-256 지문**을 복사합니다.
4. `config/android.ts`의 `sha256Fingerprints`에 그 지문을 넣고(업로드 키 지문도 넣으면 직접 설치한 테스트 앱도 전체 화면), 웹을 배포합니다.
5. `https://<사이트>/.well-known/assetlinks.json`이 지문을 보여 주는지 확인합니다.

## 4. 앱 파일 만들기 (본인 PC 또는 Claude)
2027-01-01에 Claude가 임시 서명 키(저장소 밖, 버림)로 한 번 빌드해 확인했습니다: `.apk` 약 1.1MB·`.aab` 약 1.2MB, 패키지 `com.bizon.app`, minSdk 24·targetSdk 36, 서명 검증 통과, 시작 주소 `/home`. 그 파일은 임시 키로 만든 **시험용이라 스토어에 올릴 수 없습니다**(저장소에도 없음).

필요한 것: Node.js, JDK 17 이상, Android SDK(build-tools 36.1.0, platform 36). Bubblewrap 안내를 따르면 자동으로 설치해 줍니다.
```bash
npm i -g @bubblewrap/cli
cd android
bubblewrap build     # 서명 키 비밀번호를 물어봄 → app-release-signed.apk, app-release-bundle.aab 생성
```
- 빌드 도중 Maven 저장소가 요청 과다(429)로 막히면 잠시 뒤 다시 실행하거나, Gradle 설정(`~/.gradle/init.d`)에서 구글의 Maven Central 미러(`maven-central.storage-download.googleapis.com/maven2/`)를 쓰면 됩니다.
- Bubblewrap 1.28은 최소 안드로이드 버전(minSdk) 24 미만을 허용하지 않고, SDK 폴더에 빈 `tools` 폴더가 있어야 SDK로 인식하는 버그가 있었습니다(`mkdir <SDK>/tools`).
- 구글 플레이에는 `app-release-bundle.aab`를 올립니다. `.apk`는 폰에 직접 설치해 볼 때 씁니다.
- 새 버전을 올릴 때는 `twa-manifest.json`의 `appVersionCode`를 1씩 올립니다(같거나 낮으면 거부됨). 보통 웹 수정만으로는 앱을 다시 올릴 필요가 없습니다.

## 5. 구글 플레이에 내기 전 체크
- [ ] 구글 플레이 개발자 계정($25, 업체 인증 1~4주)
- [ ] 패키지 ID·앱 이름·도메인 확정 → `twa-manifest.json` 갱신, `npm run check:android`
- [ ] 업로드 키 생성·백업 → `.aab` 빌드 → 비공개 테스트에 업로드
- [ ] 지문을 `config/android.ts`에 넣고 배포 → 폰에서 주소창 없이 열리는지 확인
- [ ] 앱 아이콘(512×512)은 임시. 최종 로고로 `scripts/generate-icons.mjs`를 다시 돌린 뒤 앱도 다시 빌드
- [ ] 스토어 등록 정보: 스크린샷(폰), 짧은/긴 설명(영어·한국어), 개인정보처리방침 주소(`/privacy`), 데이터 보안 양식, 콘텐츠 등급, **계정 삭제 안내**(앱 안 `account/delete` 화면이 있음), 신고·차단(있음)
- [ ] 약관·방침 법률 검토 완료(`config/legal.ts` 자리표시자 채우기)
- [ ] 비공개 테스트: 테스터 12명 이상이 14일 이상(조건은 제출 직전에 구글 안내로 다시 확인)

## 6. 알려진 한계
- 인터넷이 없으면 화면이 뜨지 않습니다(오프라인 화면 없음).
- 구글 로그인을 쓸 경우, 앱 안에서 로그인 창이 열리는 방식이 기기마다 다를 수 있어 **실기기 확인이 필요**합니다(아직 확인하지 못함).
- 실제 폰에서 설치·푸시·전체 화면 동작은 확인하지 못했습니다(빌드 환경에는 폰이 없음).
