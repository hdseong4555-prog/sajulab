# 2027 급여·퇴직금·주휴수당 계산기

2027년 기준 월급 실수령액, 퇴직금(퇴직소득세 포함), 주휴수당·시급 환산을 계산하는 정적 웹페이지입니다.
서버·백엔드 없이 `index.html` 하나로 동작하며, 모든 계산은 방문자 브라우저 안에서만 이루어집니다.

- 라이브: https://hdseong4555-prog.github.io/sajulab/pay-calc-2027/

## 파일

| 파일 | 역할 |
| --- | --- |
| `index.html` | 화면·SEO 메타태그·구조화 데이터(JSON-LD)·광고 슬롯 |
| `styles.css` | 모바일 우선 UI, 다크/라이트 자동 + 수동 전환 |
| `calc.js` | 계산 엔진(순수 함수, DOM 없음) |
| `table.js` | 근로소득 간이세액표 원본 데이터(646구간 × 가족 1~11명) |
| `app.js` | 입력·탭·결과 렌더링 |
| `sitemap.xml` | 검색엔진 제출용 |

## 계산 근거

- **최저임금**: 2027년 시간급 10,700원, 월 환산 2,236,300원(209시간) — 고용노동부고시 제2026-60호(2026.8.5.)
- **국민연금**: 총 10%(근로자 5%) — 2025년 국민연금법 개정 부칙, 2033년 13%까지 매년 0.5%p 인상
- **건강보험**: 총 7.19%(근로자 3.595%) — 2027년 동결(건강보험정책심의위원회 2026.9.8.)
- **장기요양보험**: 소득 대비 0.9994% = 건강보험료의 13.90%(근로자 0.4997%)
- **고용보험**: 실업급여 1.8%(근로자 0.9%). 2.0% 인상안은 2026년 12월 기준 시행령 공포 전이라 화면에서 선택 가능하게 했습니다.
- **소득세**: 「소득세법 시행령」 별표2 근로소득 간이세액표(2026.2.27. 개정) 646구간 × 공제대상가족 1~11명을 국가법령정보센터 PDF에서 그대로 옮겼습니다. 1,000만원 초과 구간은 별표2 비고 6의 산식을 적용합니다.
  - 검증: 국세청 예시(월 350만원·가족 4명 = 49,340원), 3,080천원·가족 1명 = 81,190원, 9,880천원·가족 1명 = 1,469,870원 등 5개 지점 일치.
- **퇴직금**: 평균임금 × 30일 × (총 재직일수 ÷ 365), 평균임금은 퇴직일 포함 소급 3개월 임금 총액 ÷ 그 기간 총일수
- **퇴직소득세**: 소득세법 제48조(근속연수공제·환산급여공제) + 제55조 기본세율, 지방소득세 10%

## 광고 넣는 방법

`index.html`에서 `<!-- 광고 슬롯 -->` 주석을 찾으면 두 곳(`data-slot="top"`, `data-slot="bottom"`)이 있습니다.
각 `<div class="ad-slot">…</div>` 안의 `<span>AD</span>`를 지우고 광고 코드를 붙여 넣으면 됩니다.

**애드센스**

```html
<div class="ad-slot" data-slot="top">
  <ins class="adsbygoogle"
       style="display:block"
       data-ad-client="ca-pub-XXXXXXXXXXXXXXXX"
       data-ad-slot="0000000000"
       data-ad-format="auto"
       data-full-width-responsive="true"></ins>
  <script>(adsbygoogle = window.adsbygoogle || []).push({});</script>
</div>
```

`<head>`에 애드센스 공통 스크립트(`pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-…`)도 함께 넣어야 합니다.

**카카오 애드핏**

```html
<div class="ad-slot" data-slot="top">
  <ins class="kakao_ad_area" style="display:none;"
       data-ad-unit="DAN-XXXXXXXXXXXX"
       data-ad-width="320"
       data-ad-height="100"></ins>
  <script type="text/javascript" src="//t1.daumcdn.net/kas/static/ba.min.js" async></script>
</div>
```

광고가 붙기 전에는 점선 테두리의 `AD` 자리표시자가 보입니다. 광고 코드를 넣은 뒤 `.ad-slot`의 점선·배경을 지우려면 `styles.css`의 `.ad-slot` 규칙에서 `border`, `background`, `min-height`를 제거하세요.

## 갱신이 필요할 때

- 요율이 바뀌면 `calc.js` 맨 위 `RATES` 객체만 수정하면 됩니다.
- 간이세액표가 개정되면 국가법령정보센터에서 「소득세법 시행령」 별표2를 받아 `table.js`의 문자열로 다시 옮기면 됩니다(구간 간격: 770~1,500천원 5천원, ~3,000천원 10천원, ~10,000천원 20천원, 마지막 1행이 정확히 1,000만원).
- 최저임금이 바뀌면 `RATES.minWage`와 `index.html`의 안내 문구·FAQ를 함께 고칩니다.

## 배포

```bash
git add pay-calc-2027 && git commit -m "2027 급여·퇴직금·주휴수당 계산기 추가" && git push
```

GitHub Pages(main 브랜치 루트)에 폴더가 그대로 올라가면 1분 안에 반영됩니다.

> 참고: 계산 결과는 참고용이며 법적 효력이 없습니다. 실제 공제액은 회사 신고 내용과 공단 부과 방식에 따라 달라집니다.
