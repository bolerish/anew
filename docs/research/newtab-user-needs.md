# 새 탭 페이지 사용자 니즈와 빈자리 조사

- 조사일: 2026-12-22 (아래 모든 출처의 접근일은 같다)
- 범위: 새 탭 확장 프로그램과 인접 도구(탭·북마크 관리), 브라우저 기본 새 탭
- 표기: **[사실]** 은 출처가 있는 내용, **[추론]** 은 내 해석이다. 2년보다 오래된 출처(2024-12-22 이전)에는 ⚠️ 를 붙였다.

## 0. 요약, 방법, 한계

**요약.** 사람들이 새 탭에 바라는 것은 세 가지로 모인다. 첫째, 자주 가는 곳에 바로 가기(빠른 링크·스피드 다이얼·북마크). 둘째, 빠르고 가벼운 페이지. 셋째, 내 설정과 링크를 잃지 않는 것. 마지막 항목은 가장 강한 불만 신호다(Tabliss 이슈 #268은 댓글 104개, Firefox 리뷰에서 '초기화·유실' 언급 69건 중 30건이 1–2점). 널리 쓰이는 도구들의 기능은 거의 같다. 빠른 링크, 검색창, 시계·인사말, 날씨, 배경 사진이 있고, 할 일·메모가 붙는다. 수익 모델은 두 갈래다. 하나는 계정과 클라우드 동기화를 둔 부분 유료(Momentum $39.95/년, Toby $4.5/월, Speed Dial 2 Pro)이고, 다른 하나는 무료·무계정·최소 권한(Bonjourr, Tabliss)이다. 빈자리는 이렇다. **브라우저 북마크를 원본으로 쓰면서 꾸준히 관리되는 새 탭**이 드물다. Humble(2023-10 마지막 업데이트)과 Tabliss(2022-04)는 멈췄고, 북마크 전용 새 탭은 모두 사용자 수천 명 규모다. 설정 백업, 아이콘 품질, 중복·깨진 링크 정리 같은 북마크 위생 기능은 유료 도구에만 있다. Anew는 첫 번째 빈자리에 이미 정확히 들어가 있다. 다음 후보는 설정 내보내기·동기화, 아이콘 개선, 북마크 정리 도구다.

**방법.**
1. Chrome Web Store(CWS) 상세 페이지 29개를 직접 받아 사용자 수, 평점, 평점 수, 마지막 업데이트, 인앱 결제 표시를 뽑았다.
2. 같은 확장 프로그램의 CRX를 Google 업데이트 서버에서 받아 `manifest.json`의 권한을 읽었다. 그래서 스토어 문구가 아니라 실제 선언을 근거로 쓴다.
3. Firefox Add-ons(AMO) 공개 API로 일일 사용자 수와 권한을 확인했다. 새 탭 확장 9개의 리뷰 본문 774개(그중 2024년 이후 367개)를 받아 키워드 정규식으로 주제를 셌다.
4. 오픈소스 새 탭 3개(Bonjourr, Tabliss, Humble New Tab Page)의 GitHub 이슈를 리액션 수와 댓글 수로 정렬하고 주제별로 검색했다.
5. Hacker News(Algolia API)에서 새 탭 관련 상위 글과 댓글을 읽었다.
6. 플랫폼 사실은 developer.chrome.com, MDN, Chrome 고객센터, Firefox 릴리스 노트, Microsoft Edge 정책 문서에서 확인했다.

**한계.**
- Reddit(www·old 모두), Momentum 공식 피드백 보드(momentum.nolt.io), Mozilla Connect, support.mozilla.org는 자동 접근을 막아(403 또는 JS 챌린지) 읽지 못했다. 이 출처의 내용은 쓰지 않았고, Mozilla Connect는 검색 결과 요약만 '미검증'으로 표시했다.
- CWS 리뷰 페이지는 서버에서 최근 리뷰 약 10개만 내려준다. 그래서 CWS 리뷰는 세지 않고 예시로만 썼다. 리뷰 수치는 AMO 기준이며 Firefox 사용자에 치우친다.
- 리뷰 주제 분류는 키워드 매칭이다. 한 리뷰가 여러 주제에 걸리고, 오분류도 있다. 정밀 수치가 아니라 상대적 크기로 읽어야 한다.
- GitHub 리액션 수는 작다(최대 +44). 오픈소스 사용자층이 내는 목소리라 일반 사용자를 대표하지 않는다.
- CWS 사용자 수는 반올림된 구간 값(예: "2M", "400K")이다. Edge Add-ons 수치는 확인하지 않았다.

## 1. Q1 — 사람들은 새 탭에서 무엇을 원하나

수치 출처: (G) GitHub 이슈 리액션/댓글, (A) AMO 리뷰 774개 중 해당 주제 언급 수와 그중 1–2점 수, (H) Hacker News.

| # | 주제 | 근거 (수치) | 신호 강도 |
|---|---|---|---|
| 1 | **설정·링크를 잃지 않기(백업, 동기화, 초기화 방지)** | (G) Tabliss #268 "resets to default settings" 👍11·댓글 104 ⚠️2020, #69 기기 간 동기화 댓글 21 ⚠️2018, #257 백업/복원 👍11 ⚠️2020, #176 Firefox 설정 저장 안 됨 👍10·댓글 16 ⚠️2019, #298 설정 가져오기/내보내기 👍4 ⚠️2020. Bonjourr #458 "links disappeared after 20.1.1" 👍4·댓글 27(2024-10), #560 자동 동기화. Humble #3 설정 동기화 ⚠️2013. (A) 69건 중 30건이 1–2점. 2024년 이후 28건 중 9건이 1–2점. CWS Momentum 1점 리뷰(2026-10-06): "The extension set itself back without reason and i lost all my tabs." | **최상**. 낮은 평점과 가장 자주 함께 나온다 |
| 2 | **북마크·자주 가는 곳에 바로 가기** | (G) Tabliss #171 "Show hidden bookmark bar on Chrome when opening new tab" 👍17 ⚠️2019, #389 "Widget that shows a bookmarks folder as quick links" 👍16 ⚠️2021. Bonjourr #34 "groups for bookmarks" 👍8 ⚠️2020, #265 "Bookmark bar support" 댓글 11 ⚠️2023, #405 저장된 탭 그룹·북마크 지원 👍3(2024-07). Humble #56 "Direct Edit, Drag & drop" 👍8 ⚠️2018, #54 북마크 직접 삭제·이름 변경 👍3 ⚠️2018, #130 북마크 검색(2025-10). (H) StarterTab Show HN(332점) 댓글: "only thing missing is a bookmarks tile!" ⚠️2022. (A) 'bookmark' 47건. 설치 규모: 스피드 다이얼 계열 FVD 500K, Speed Dial 2 300K | **상**. 수요가 크고 오래 지속됐다 |
| 3 | **아이콘·썸네일 품질** | (G) Tabliss #34 사이트 로고 👍12 ⚠️2018, #650 사용자 지정 이미지 👍11 ⚠️2023, #10 topSites 썸네일 👍8 ⚠️2017, #502 커스텀 favicon 👍7 ⚠️2022. Humble #104 "Store favicons locally" 👍7 ⚠️2022, #111 고화질 favicon ⚠️2023. Bonjourr #58 "Quick link icons take some time to load" 댓글 15 ⚠️2021, #924 favicon 오프라인 캐시(2026-09), #758 "Bonjourr sends sensitive data to favicon service"(2026-01). (A) 64건 중 22건 1–2점. Speed Dial 2가 커스텀 이미지를 Pro로 옮긴 뒤 1점 리뷰가 이어졌다(2024-08-04, 2026-01-01 등) | **상** |
| 4 | **빠르고 가벼움** | [사실] Chrome 문서: "Users expect built-in browser pages to open instantly." (G) Humble #127 "it does not load fast" 댓글 13(2025-08), #30 첫 화면 깜빡임 캐시 댓글 11 ⚠️2015. Tabliss #67 "New tab are slow to load" 👍6 ⚠️2018. (A) 39건, 대부분 칭찬(1–2점 6건). (H) "I love how fast everything works!" ⚠️2022 | **상**. 불만보다 만족의 조건으로 나타난다 |
| 5 | **광고·추적 없음, 최소 권한** | (H) "Firefox update added more sponsored content on new-tab page" 86점·댓글 80(2024-09), "Firefox shows ads for Booking.com in New Tab page" 128점 ⚠️2019. (A) 31건 중 19건 1–2점. Speed Dial 2 리뷰(2026-11-13): 새 설정이 "Share bookmarks information with extension developer"를 요구. Tabliss와 Bonjourr는 스토어 설명 첫 줄에 "requires no permissions", "collects no data"를 내건다 | **중상**. 위반하면 바로 1점이 된다 |
| 6 | **무료 유지, 기존 기능 유료화 반대** | (A) 2024년 이후 유료 관련 22건 중 13건이 1–2점. "Hiding previously free features behind a paywall … is a dark pattern"(Speed Dial 2, 2025-08-23). "now everything is behind a paywall"(Group Speed Dial, 2025-05-05) | **중상** |
| 7 | **꾸미기(배경, 글꼴, 색, 다크 모드)** | (A) 가장 많은 언급 102건. 대부분 칭찬이고 1–2점은 18건. (G) Bonjourr #113 글꼴 색 댓글 13, #634 Custom CSS 👍4·댓글 14, Tabliss #720 다크/라이트별 설정 ⚠️2024-12. (H) 라이트·다크 모드마다 다른 테마를 쓰게 해 달라는 요청 ⚠️2022 | **중**. 있으면 칭찬받지만 없다고 떠나지는 않는다 |
| 8 | **위젯: 캘린더, 날씨, 할 일·메모, RSS, 카운트다운** | (G) Tabliss #9 Google Calendar 👍19 ⚠️2017, #110 날씨 예보 👍8 ⚠️2019, #183 카운트다운 👍7 ⚠️2019, #19·#58 할 일·메모 👍6씩 ⚠️2017–18. Bonjourr #416 캘린더 👍7(2024-08), #647 "RSS Feed viewer" 👍6(2025-06), #529 캘린더 이벤트 👍3. (H) "An RSS feed tile would be nice" ⚠️2022 | **중**. 캘린더가 가장 많다 |
| 9 | **검색: 원하는 엔진, 자동 포커스** | (G) Tabliss #342 커스텀 검색엔진 👍5·댓글 17 ⚠️2021. Bonjourr #503 "Automatically focus on Bonjourr when opening a new tab" 댓글 14(2024-12), #206 검색 제안 댓글 13 ⚠️2023. Tabliss #25 주소창 포커스 댓글 8 ⚠️2018. (A) 'focus/address bar' 23건 | **중**. 포커스는 플랫폼 제약이다(§3) |
| 10 | **탭·세션 관리(최근 닫은 탭, 탭 저장)** | 설치 규모: Session Buddy 1M, Toby 300K, Workona 100K(CWS). (G) Humble #20 "Open recently closed windows" 댓글 9 ⚠️2014, 최근 닫은 탭 관련 이슈 7개. Bonjourr #405 | **중**. 별도 도구로 해결하는 수요다 |
| 11 | **아무것도 없는 새 탭(방해 없음)** | Empty New Tab Page 사용자 100K(CWS). (H) "Thank the Lord for about:blank", "Humble New Tab Page is how I solved mine. I don't need any distractions." ⚠️2022 | **중**. 기능 추가보다 '덜어내기' 쪽 수요다 |

[추론] 1, 3, 5, 6은 '있으면 좋은 기능'이 아니라 '깨지면 떠나는 조건'이다. 낮은 평점이 몰리는 곳도 여기다. 반면 7, 8은 요청은 많아도 낮은 평점과는 덜 이어진다.

## 2. Q2 — 널리 쓰이는 도구는 무엇을 공유하나

### 2.1 비교표

권한은 CRX 매니페스트에서 직접 읽었다. "설치 시"는 `permissions`와 `host_permissions`, "선택"은 `optional_*`이다. 수치는 2026-12-22 CWS 기준이다.

| 도구 | CWS 사용자 | 평점(수) | 마지막 업데이트 | 핵심 기능 | 가격 | 설치 시 권한 / 선택 권한 |
|---|---|---|---|---|---|---|
| Momentum | 2M | 4.2 (13.7K) | 2026-12-15 | 배경 사진, 명언, 포커스, 할 일, 링크, 날씨, 검색 | 무료 + Plus $39.95/년(포커스 모드, 사이트 차단, 포모도로, 작업 도구 연동 등) | offscreen, unlimitedStorage, idle / bookmarks, tabs, sessions, topSites, favicon, … + `*://*/*` |
| Session Buddy | 1M | 3.3 (25.2K) | 2026-04-28 | 세션 저장·복원, 탭 검색, 15개 이상 형식 내보내기, 무계정 | 무료 | tabs, storage, alarms (새 탭 대체 없음) |
| Speed Dial [FVD] | 500K | 4.4 (117.8K) | 2026-12-16 | 3D 스피드 다이얼, 그룹, 자주 방문, 동기화 | 부분 유료(인앱) | tabs, **history**, **management**, scripting, `*://*/*`, `<all_urls>` |
| Infinity New Tab | 400K | 4.5 (11.8K) | 2026-08-26 | 아이콘 그리드, 배경, 클라우드 동기화, 할 일, 메모, Gmail 알림 | 무료 + 제휴 링크(스토어 설명에 "affiliate links" 공개) | activeTab, storage, search, background / bookmarks, topSites, history, … + `<all_urls>` |
| daily.dev | 400K | 4.9 (2.9K) | 2026-12-15 | 개발자 뉴스 피드, 커뮤니티, 북마크 | 무료 + Plus | scripting + daily.dev 호스트 / topSites, bookmarks, `*://*/*` |
| Raindrop.io | 400K | 4.2 (791) | 2026-12-01 | 클라우드 북마크(새 탭 대체 아님) | 무료 + Pro(전문 검색, 백업, **중복·깨진 링크 찾기**) | contextMenus, activeTab, scripting, storage, sidePanel / tabs, `*://*/*` |
| Bonjourr | 300K | 4.9 (25.1K) | 2026-07-09 | 미니멀 디자인, 빠른 링크, 메모, 포모도로, 날씨, CSS, 43개 언어 | 무료, 기부 | **storage만** / bookmarks, topSites, search |
| Speed Dial 2 | 300K | 4.6 (8.4K) | 2026-10-20 | 스피드 다이얼, 그룹, 최근 닫은 탭, 북마크 검색, 동기화 | 무료 + Pro(리뷰상 약 $12.99/년, 공식 가격은 미검증) | topSites, tabs, favicon, `<all_urls>` / sessions, bookmarks |
| Toby | 300K | 4.0 (3.4K) | 2026-11-27 | 탭을 컬렉션으로 저장, 새 탭 보드 | 무료 60탭까지, $4.5/월부터 | tabs, cookies, sidePanel, DNR + gettoby 호스트 / `<all_urls>` |
| Tabliss | 100K (AMO 74K) | 4.6 (393) | ⚠️ 2022-04-25 | 배경, 위젯(시계, 날씨, 할 일, 빠른 링크) | 무료, 오픈소스 | **storage만** |
| start.me | 100K | 4.4 (1.4K) | ⚠️ 2024-01-26 | 웹 대시보드, 북마크, RSS, 위젯 3,500개, 공유 | 부분 유료 | storage, activeTab + start.me / tabs, bookmarks |
| Workona | 100K | 4.2 (3.8K) | 2026-10-09 | 프로젝트별 스페이스, 탭 일시 중지 | 무료 + Pro/Team | history, tabs, … (새 탭 대체 없음) |
| Empty New Tab Page | 100K | 4.6 (1.2K) | ⚠️ 2024-10-16 | 빈 페이지 | 무료 | 없음 |
| Awesome New Tab Page | 80K | 3.8 (13.6K) | 2026-07-10 | 타일 그리드, 위젯 | 무료 | tabs, storage, favicon / `<all_urls>` |
| Humble New Tab Page | 30K | 4.9 (1.1K) | ⚠️ 2023-10-16 | 북마크 폴더를 열로 표시, 최근 닫은 탭 | 무료, 오픈소스 | bookmarks, favicon, topSites, tabs, sessions, fontSettings |
| **북마크 전용 소형**: TabMark / BNTP / Bookmarks@newtab | 5K / 3K / 1K | 4.6 / 4.8 / 5.0 | 2025-03 / 2026-05 / 2026-08 | 브라우저 북마크를 새 탭에 표시 | 무료 | bookmarks, favicon 중심(TabMark는 history, management, 전체 호스트까지) |
| **Anew** | 13 | 평점 없음 | 2026-12-15 (v1.3.4) | 북마크 폴더 탐색·편집, 북마크 검색, 폴더 RSS, 날씨, 날짜 | 무료 | bookmarks, favicon, fontSettings, storage, geolocation / 사이트 호스트(RSS) |

Firefox(AMO 일일 사용자): Tabliss 74,154명(⚠️ 2022-04 이후 업데이트 없음), New Tab Override 67,242명, Raindrop 43,575명, Group Speed Dial 37,934명, Bonjourr 13,497명, Speed Dial 2 10,288명. Momentum, Infinity, Humble, Toby의 AMO 페이지는 API가 "Authentication credentials were not provided"를 돌려줘 공개 목록에서 확인하지 못했다(미검증).

### 2.2 브라우저 기본 새 탭

- **Chrome** [사실]: 바로가기("My shortcuts" 또는 "Most visited sites"), 테마·배경 업로드·매일 바뀌는 배경, 색, 다크 모드, AI 테마, Chrome Cards("Resume browsing", 다른 기기의 탭 "Continue with these tabs", 관리형 기기의 Drive 카드)를 제공한다. 이 화면을 꾸미려면 "you must be signed in to your Google Account and use Google as your default search engine"이어야 한다.
- **Firefox** [사실, 릴리스 노트]: 130에서 미국·캐나다 날씨(2024-09) ⚠️, 139에서 사용자 배경 이미지·색(2025-05), 140에서 새 탭의 Pocket 통합 제거(2025-06), 142에서 미국 추천 기사 주제별 묶음, 146에서 EU 날씨 동의 흐름, 151에서 새 레이아웃 "will enable upcoming features, from widgets to shortcuts improvements"(2026-05-19), 153에서 새 탭에 주소창 추가(2026-07-21, 점진 배포), 158에서 사용자 배경 라이브러리(2026-10-13)를 넣었다. 목록(Lists)·타이머 위젯은 Mozilla Connect 공지에서 Firefox Labs로 소개됐다는 검색 요약만 확인했다(**미검증**, 본문은 403으로 막힘).
- **Edge** [사실, 관리 정책 목록]: 정책 이름으로 기능 구성을 알 수 있다. `NewTabPageQuickLinksEnabled`(빠른 링크), `NewTabPageContentEnabled`(Microsoft 콘텐츠 피드), `NewTabPageAllowedBackgroundTypes`(배경), `NewTabPageBingChatEnabled`(Bing 채팅 진입점), `NewTabPageAppLauncherEnabled`(앱 런처). 소비자용 도움말 페이지는 찾지 못했다.

### 2.3 공통 기능과 패턴

**공통 기능** [사실, §2.1 설명 기준]: 빠른 링크/스피드 다이얼(거의 전부), 검색창(거의 전부), 배경 이미지(Momentum, Bonjourr, Tabliss, Infinity, Chrome, Firefox), 날씨(Momentum, Bonjourr, Tabliss, Infinity, Firefox), 할 일·메모(Momentum, Bonjourr, Tabliss, Infinity, start.me, Toby, Firefox Labs), 시계·인사말.

**설계 패턴**
- [사실] 프라이버시를 내세우는 도구는 설치 시 `storage`만 요청하고, 북마크·topSites는 선택 권한으로 미룬다(Bonjourr, Tabliss). Momentum도 대부분을 선택 권한으로 옮겼다. 반대로 오래된 스피드 다이얼은 설치 때부터 넓은 권한을 요구한다(FVD: history, management, 모든 사이트).
- [사실] 브라우저 북마크를 원본으로 쓰는 도구는 Humble, BNTP, TabMark, Bookmarks@newtab뿐이고 모두 사용자 30K 이하다. 큰 도구는 자체 링크 저장소를 둔다(스피드 다이얼, Infinity, Toby, start.me). Bonjourr는 자체 빠른 링크가 기본이고, 브라우저 북마크는 선택 권한을 받아 연동한다(이슈 #753, #34).
- [사실] Chrome의 "Change back to Google?" 알림을 넘기는 것이 첫 경험의 일부다. Momentum과 Speed Dial 2는 스토어 설명에서 "Keep it" 버튼을 누르라고 안내한다.
- [추론] 기본 새 탭이 바로가기, 배경, 날씨, 다크 모드를 흡수했다. 그래서 '예쁜 배경과 시계'만으로는 설치 이유가 약해졌다. 활발히 크는 쪽은 뚜렷한 작업이 있는 도구다(daily.dev는 뉴스, Toby는 탭 저장).

**수익·운영 패턴** [사실]
- 계정과 클라우드 동기화를 둔 구독: Momentum $39.95/년, Toby $4.5–8/월, Raindrop Pro, Workona Pro, Speed Dial 2 Pro.
- 제휴 링크: Infinity("Some merchant shortcuts in Infinity may use affiliate links").
- 기부: Bonjourr("donations are the only way we're able to keep it running").
- 스폰서 콘텐츠: Firefox 기본 새 탭.
- 수익 없는 오픈소스는 유지보수가 멈추는 경향이 있다: Tabliss(2022), Humble(2023). Tabliss #606 "Is this project still alive?"(2023).

## 3. Q3 — 아직 채워지지 않은 니즈

"Anew 적합도"는 다음 셋 중 하나다. **이미 커버**(Anew가 이미 한다), **맞음**(북마크 중심 확장에 자연스럽다), **안 맞음**(범위 밖이거나 플랫폼이 막는다).

| 니즈 | 근거 | 부분적으로 채우는 도구 | Anew 적합도 | 신뢰도 |
|---|---|---|---|---|
| 확장 프로그램 새 탭을 쓰면 Chrome 북마크바 "새 탭에서만 표시"가 사라짐. 새 탭에서 북마크를 보고 싶음 | Tabliss #171 👍17, #760(2026-07), #765(2026-09), #662(Brave) | Humble(멈춤), BNTP, TabMark | **이미 커버**. 북마크 폴더가 페이지의 본체다 | 중상 |
| 브라우저 북마크를 그대로 쓰고(별도 DB 없이) 새 탭에서 바로 편집 | Tabliss #389 👍16, Bonjourr #34 👍8 / #265 / #786, Humble #56 👍8 / #54 | Humble(2023 이후 멈춤), 소형 북마크 새 탭들(≤5K) | **이미 커버**(폴더 탐색, 추가·편집·삭제, 끌어서 정렬) | 상 |
| 설정이 사라지지 않고 기기 간에 따라옴(백업, 가져오기·내보내기, 동기화) | §1 #1. 낮은 평점과 가장 강하게 연결된다 | Tabliss(sync, 멈춤), Bonjourr(내보내기), 유료 도구는 계정 동기화 | **맞음**. Anew의 북마크는 브라우저 동기화를 따르지만, 설정은 모두 `storage.local`에만 있다(`entrypoints/newtab/settings/*/model`, `local:newtab:…` 키) | 상 |
| 아이콘이 빠짐없이 선명하게, 제3자 서버로 URL을 보내지 않고 | §1 #3. Bonjourr #758(favicon 서비스로 URL 유출 우려), Speed Dial 2 커스텀 이미지 유료화 반발 | Chrome `_favicon` 캐시(방문한 사이트만), Speed Dial 2 Pro | **맞음**. Anew는 Chrome에서 로컬 `_favicon`을 쓰고, Firefox에서는 첫 글자를 보여 준다(`bookmark/lib/item-view.ts`). 북마크별 사용자 아이콘은 없다 | 중상 |
| 무료·무계정·무추적이면서 꾸준히 관리됨 | §1 #5·#6. Tabliss·Humble 정체 | Bonjourr(활발, 북마크 중심 아님) | **이미 커버**(서버 없음). 다만 Chrome 설치 경고에 "Read and change your bookmarks", "Read the icons of the websites you visit", "Detect your physical location"이 뜬다. Chrome에서 `geolocation`은 선택 권한으로 선언할 수 없다(권한 API 문서의 예외 목록) | 중 |
| 북마크 정리: 중복, 깨진 링크, 빈 폴더 | 수요 근거는 간접적이다. Raindrop Pro와 Toby 유료 플랜이 판매 기능으로 내건다("Duplicate and broken links finder", "Remove duplicates"). 새 탭 도구 중 무료로 제공하는 곳은 찾지 못했다 | Raindrop Pro, Toby 유료 | **맞음**. 깨진 링크 검사에는 RSS처럼 사이트별 선택 호스트 권한을 쓸 수 있다 | 중하 |
| 열린 탭을 한 번에 저장하고 다시 열기 | Session Buddy 1M, Toby 300K(무료 60탭 제한), Bonjourr #405 | Toby, Session Buddy, Workona(모두 자체 저장소) | **맞음**: '열린 탭 → 북마크 폴더' 방식이면 자체 저장소 없이 된다. URL을 읽으려면 `tabs` 권한이 필요하고, 경고 문구는 "Read your browsing history on all your signed-in devices"다(선택 권한으로 둘 수 있다) | 중 |
| 최근 닫은 탭, 다른 기기의 탭 | Humble 관련 이슈 7개, Speed Dial 2 기능, Chrome 기본 카드 | Chrome 기본 새 탭, Humble, Speed Dial 2 | 맞음(약함). `sessions` 권한과 경고가 따른다 | 중하 |
| 북마크, 열린 탭, 기록을 한 검색창에서 | Yellopages Show HN(2026-01) 설명, Toby의 기록 검색은 유료 | Toby(유료), Speed Dial 2 | 일부 커버(북마크와 웹 검색은 됨) | 중하 |
| 새 탭에서 RSS·피드 | Bonjourr #647 👍6, HN 댓글, start.me RSS | start.me, daily.dev(개발 뉴스 한정) | **이미 커버**. 북마크 폴더를 RSS 원천으로 쓰는 조합은 비교 대상 중 Anew에만 있다 | 중 |
| 캘린더 일정 | Tabliss #9 👍19, Bonjourr #416 👍7 / #529 👍3 | Momentum(가격 페이지에 "Calendar" 항목이 있으나 무료/유료 범위는 미검증), start.me 위젯 | **안 맞음**. OAuth/`identity`가 필요하고 핵심 밖이다. ICS URL 구독 정도라면 가능하다는 것이 추론 | 중 |
| 할 일·메모·포모도로 | 요청은 많다(§1 #8) | 이미 흔하다: Momentum, Bonjourr, Tabliss, Firefox Labs | 안 맞음. 빈자리가 아니다 | 상 |
| 새 탭이 열리면 검색창에 바로 입력 | Bonjourr #503 댓글 14, Tabliss #25 | 없음 | **안 맞음(플랫폼이 막음)**. Chrome: "new tabs give keyboard focus to the address bar first" | 상 |
| 시크릿 창, Firefox Android에서도 같은 새 탭 | Chrome 문서: "In incognito windows, extensions can't override New Tab pages". AMO 리뷰: Firefox 모바일은 새 탭 대체를 허용하지 않는다(사용자 주장, 미검증) | 없음 | 안 맞음(플랫폼이 막음) | 상(Chrome) / 하(Android) |
| Firefox에서 관리되는 북마크 새 탭 | AMO: Tabliss 74K명이 2022년 버전을 쓰고 있고, Bonjourr는 13.5K명 | Bonjourr, New Tab Override(URL 지정만) | **맞음**. README에는 "Firefox: coming soon" | 중 |

## 4. Anew에 만들 가치가 있어 보이는 것 (추론, 순위)

1. **설정 내보내기·가져오기, 그리고 선택적 `storage.sync`.** 가장 강한 불만(설정 유실)을 겨냥한다. 권한이 늘지 않고 구현 범위도 작다. 북마크는 이미 브라우저가 동기화하므로 설정만 따라오면 '새 기기에서도 그대로'가 완성된다.
2. **Firefox 출시.** 기능이라기보다 배포 문제지만, Firefox에는 멈춘 Tabliss를 쓰는 사용자 74K명이 있다. 매니페스트는 이미 Firefox용 분기를 갖고 있다(`wxt.config.ts`).
3. **북마크 아이콘 개선.** 북마크별 사용자 아이콘(로컬 저장)을 지원하고, Firefox에서는 첫 글자 대신 사이트 자신의 아이콘을 쓴다. 제3자 favicon 서비스는 쓰지 않는다. 아이콘 요청은 수요가 크고 경쟁 도구가 유료로 막아 둔 영역이다. 사이트에 직접 요청하려면 선택 호스트 권한이 필요하고, 그만큼 비용이 든다.
4. **북마크 정리 도구.** 중복 북마크, 빈 폴더, 깨진 링크를 찾아 준다. 깨진 링크 검사는 사이트별로 허락받는다. 유료 도구의 판매 기능을 북마크 중심 새 탭에 무료로 넣는 셈이다. 다만 수요 근거가 간접적이라 순위를 낮췄다.
5. **열린 탭을 북마크 폴더로 저장, 폴더 전체 열기.** 탭 관리 수요(Session Buddy 1M, Toby 300K)를 자체 DB 없이 북마크로 흡수한다. `tabs`는 선택 권한으로 두고 기능을 켤 때만 요청한다.
6. (보류) 최근 닫은 탭. `sessions` 경고가 '최소 권한' 포지션과 부딪힌다. Chrome 기본 새 탭에 이미 비슷한 기능이 있다.

하지 말 것(추론): 할 일·포모도로·명언·AI 위젯. 이미 흔하고, Firefox와 Chrome 기본 새 탭도 흡수하는 중이며, 북마크 중심이라는 정체성을 흐린다.

## 5. 출처

모두 2026-12-22에 접근했다. 괄호 안은 출처의 날짜다.

**스토어 (CWS 상세, 2026-12-22 현재 값)**
- Momentum https://chromewebstore.google.com/detail/laookkfknpbbblfpciffpaejjkokdgca — 2M, 4.2(13.7K), 인앱 결제, "Keep it" 안내. 리뷰 페이지 …/reviews 에 별점 분포와 1점 리뷰(2026-10-06)
- Session Buddy https://chromewebstore.google.com/detail/edacconmaakjimmfgnblocblbcdcpbko
- Speed Dial [FVD] https://chromewebstore.google.com/detail/llaficoajjainaijghjlofdfmbjpebpa
- Infinity New Tab https://chromewebstore.google.com/detail/dbfmnekepjoapopniengjbcpnbljalfg — 제휴 링크 공개
- daily.dev https://chromewebstore.google.com/detail/jlmpjdjjbgclbocgajdjefcidcncaied
- Raindrop.io https://chromewebstore.google.com/detail/ldgfbffkinooeloadekpmfoklnobpien
- Bonjourr https://chromewebstore.google.com/detail/dlnejlppicbjfcfcedcflplfjajinajd
- Speed Dial 2 https://chromewebstore.google.com/detail/jpfpebmajhhopeonhlcgidhclcccjcik
- Toby https://chromewebstore.google.com/detail/hddnkoipeenegfoeaoibdmnaalmgkpip
- Tabliss https://chromewebstore.google.com/detail/hipekcciheckooncpjeljhnekcoolahp
- start.me https://chromewebstore.google.com/detail/cfmnkhhioonhiehehedmnjibmampjiab
- Workona https://chromewebstore.google.com/detail/ailcmbgekjpnablpdkmaaccecekgdhlh
- Empty New Tab Page https://chromewebstore.google.com/detail/dpjamkmjmigaoobjbekmfgabipmfilij
- Awesome New Tab Page https://chromewebstore.google.com/detail/mgmiemnjjchgkmgbeljfocdjjnpjnmcg
- Humble New Tab Page https://chromewebstore.google.com/detail/mfgdmpfihlmdekaclngibpjhdebndhdj
- TabMark https://chromewebstore.google.com/detail/jpejneelbjckppjapemgfeheifljmaib, BNTP https://chromewebstore.google.com/detail/feeleilgbmkkpapllljmclmbeddcdeeh, Bookmarks@newtab https://chromewebstore.google.com/detail/iceijoabkonabhjmokfmkbifmoogagoe
- Anew https://chromewebstore.google.com/detail/ldneponnlimkbgkfnafacikfdoijkmph
- 권한: 각 ID의 CRX를 `https://clients2.google.com/service/update2/crx?response=redirect&prodversion=131.0&acceptformat=crx2,crx3&x=id%3D<ID>%26uc` 에서 받아 `manifest.json`을 읽었다(MONKNOW와 "New Tab"은 받지 못했다)

**AMO**
- 애드온 API https://addons.mozilla.org/api/v5/addons/addon/{tabliss, bonjourr-startpage, new-tab-override, raindropio, groupspeeddial, …}/ — 일일 사용자, 평점, 권한
- 검색 API https://addons.mozilla.org/api/v5/addons/search/?q=new%20tab&sort=users&type=extension
- 리뷰 API https://addons.mozilla.org/api/v5/ratings/rating/?addon=<slug> — 9개 애드온, 본문 있는 리뷰 774개(2017–2026, 2024년 이후 367개). 인용한 리뷰: Speed Dial 2(2024-08-04, 2025-08-15, 2025-08-23, 2026-01-01, 2026-11-13), Group Speed Dial(2025-05-05, 2025-05-12)

**GitHub 이슈** (리액션·댓글 수는 2026-12-22 값)
- Tabliss https://github.com/joelshepherd/tabliss/issues/ — #9, #10, #19, #25, #34, #58, #67, #69, #110, #171, #176, #183, #257, #268, #298, #342, #389, #502, #606, #650, #662, #720, #760, #765
- Bonjourr https://github.com/victrme/Bonjourr/issues/ — #34, #58, #113, #206, #265, #405, #416, #458, #503, #529, #560, #634, #647, #758, #786, #924
- Humble New Tab Page https://github.com/ibillingsley/HumbleNewTabPage/issues/ — #3, #20, #30, #54, #56, #104, #111, #127, #130

**Hacker News**
- "Show HN: I solved my New Tab page" https://news.ycombinator.com/item?id=33351585 (⚠️2022-10, 332점, 댓글 141)
- "Firefox update added more sponsored content on new-tab page" https://news.ycombinator.com/item?id=41497051 (2024-09, 86점)
- "Firefox shows ads for Booking.com in New Tab page" https://news.ycombinator.com/item?id=18800360 (⚠️2019-01, 128점)
- "Show HN: Yellopages – New tab Chrome extension" https://news.ycombinator.com/item?id=46547580 (2026-01)

**플랫폼, 기본 새 탭**
- Chrome, Override Chrome pages https://developer.chrome.com/docs/extensions/develop/ui/override-chrome-pages — 확장 하나당 페이지 하나, 시크릿 창에서는 대체 불가, "quick and small", 주소창이 먼저 포커스를 받음
- Chrome 권한 목록 https://developer.chrome.com/docs/extensions/reference/permissions-list — 경고 문구
- Chrome 권한 API https://developer.chrome.com/docs/extensions/reference/api/permissions — 선택 권한으로 둘 수 없는 예외(geolocation 포함)
- MDN chrome_url_overrides https://developer.mozilla.org/en-US/docs/Mozilla/Add-ons/WebExtensions/manifest.json/chrome_url_overrides
- Chrome 새 탭 맞춤설정 https://support.google.com/chrome/answer/11032183?hl=en
- Firefox 릴리스 노트 https://www.firefox.com/en-US/firefox/{130,134,135,139,140,142,145,146,151,153,158}.0/releasenotes/ (2024-09 – 2026-10)
- Edge 정책 목록 https://learn.microsoft.com/en-us/deployedge/microsoft-edge-policies
- Mozilla Connect 위젯 공지 https://connect.mozilla.org/t5/firefox-labs/new-in-firefox-labs-nightly-and-beta-to-start-productivity/m-p/103582 — **본문은 403. 검색 결과 요약만 봤고 미검증**

**가격 페이지**
- Momentum https://momentumdash.com/plus — Free $0, Plus $39.95/년
- Toby https://www.gettoby.com/pricing — 무료 60탭, $4.5 / $8 per member/월(연간 결제)
- Raindrop.io https://raindrop.io/pro/buy — Pro에 "Duplicate and broken links finder", "Daily backups"
- Bonjourr https://bonjourr.fr/ — 기부 안내

**읽지 못한 출처**: Reddit(old·www, 자동 접근 차단), https://momentum.nolt.io/top(403), connect.mozilla.org(403/챌린지), support.mozilla.org(JS 챌린지), Edge 소비자 도움말(URL을 찾지 못함), Infinity·Workona·start.me·Speed Dial 2 가격(본문에 가격 없음 또는 빈 응답).
