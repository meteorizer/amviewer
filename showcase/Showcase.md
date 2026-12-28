# 페르세우스 유성우 관측 노트

**AMViewer 렌더링 샘플**　·　[수식 예제](#수식-예제)　/　[관측 기록](#관측-기록)　/　[코드 비교](#코드-비교)　/　[문법 모음](#문법-모음)　/　[통신 흐름](#통신-흐름)

![산등성이 위로 쏟아지는 유성 · 로컬 PNG](night.png)

*그림 1. 로컬 PNG 이미지*　·　아래 관측 기록과 수치는 렌더링 확인용 가상 데이터입니다.

## 수식 예제

**인라인 수식**　관측 시간 $T=4\,\mathrm{h}$ 동안 유성 $N=86$개를 기록했습니다. 시간당 평균은 $\bar{x}=21.5$개입니다.

**블록 수식**　시간대별 관측 수를 더한 뒤 관측 시간으로 나눕니다.

$$
\bar{x}=\frac{1}{n}\sum_{i=1}^{n}x_i
=\frac{8+20+38+20}{4}=21.5
$$

**행렬과 제곱근**　두 관측소의 가상 기록을 행렬로 나타내고, 관측값의 표준편차를 정의합니다.

~~~math
A=\begin{pmatrix}
8 & 20 & 38 & 20 \\
7 & 19 & 35 & 18
\end{pmatrix}
\qquad
\sigma=\sqrt{\frac{1}{n}\sum_{i=1}^{n}(x_i-\bar{x})^2}
~~~

**적분과 그리스 문자**　정규분포의 확률 밀도를 전 구간에서 적분하면 1입니다.

$$
\int_{-\infty}^{\infty}
\frac{1}{\sigma\sqrt{2\pi}}
\exp\!\left(-\frac{(x-\mu)^2}{2\sigma^2}\right)\,dx=1
$$

## 관측 기록

네 시간 동안 **86개**의 유성을 기록했습니다. 가장 많이 보인 시간은 ==03시부터 04시까지==입니다.[^peak]

```svg
<svg xmlns="http://www.w3.org/2000/svg" width="900" height="176" viewBox="0 0 900 176">
<rect width="900" height="176" rx="10" fill="#101f35"/>
<g font-family="Segoe UI, Malgun Gothic, sans-serif" font-size="14" fill="#bad2e8">
<text x="26" y="32" fill="#77ded3" font-weight="bold">시간대별 유성 수</text>
<text x="870" y="32" text-anchor="end">SVG  /  01</text>
<path d="M55 128H854 M55 88H854 M55 48H854" stroke="#2d425b"/>
<path d="M78 112 L325 88 L572 49 L822 88 V128 H78Z" fill="#45ceba" opacity=".13"/>
<path d="M78 112 L325 88 L572 49 L822 88" fill="none" stroke="#54dac9" stroke-width="3"/>
<g fill="#fff" text-anchor="middle" font-weight="bold">
<circle cx="78" cy="112" r="5"/><circle cx="325" cy="88" r="5"/><circle cx="572" cy="49" r="6" fill="#ffcc80"/><circle cx="822" cy="88" r="5"/>
<text x="78" y="97">8</text><text x="325" y="73">20</text><text x="572" y="33" fill="#ffcc80">38</text><text x="822" y="73">20</text>
</g>
<g text-anchor="middle"><text x="78" y="155">01–02시</text><text x="325" y="155">02–03시</text><text x="572" y="155">03–04시</text><text x="822" y="155">04–05시</text></g>
</g></svg>
```

### Mermaid · 관측 절차

```mermaid
flowchart LR
  A[촬영] --> B{궤적 발견}
  B -->|예| C[프레임 대조]
  B -->|아니요| A
  C --> D[기록 저장]
  style D fill:#9fe8da,stroke:#269783,color:#102d35
```

### GFM · 표와 작업 목록

| 시간대 | 유성 수 | 관측자 | 비고 |
| :--- | ---: | :---: | --- |
| 01–02시 | 8 | 지우 | 구름이 걷힘 |
| 02–03시 | 20 | 민서 | 북동쪽 시야 확보 |
| 03–04시 | **38** | 지우 | ==최다 관측== |
| 04–05시 | 20 | 민서 | 여명 시작 |

- [x] 카메라 시계 동기화
- [x] 중복 프레임 제거
- [ ] 관측 보고서 작성
  - [x] 시간대별 집계
  - [ ] 원본 사진 선별

## 코드 비교

### Python · 관측값 집계

```python
from statistics import mean

def summarize(counts: list[int]) -> str:
    # 시간당 평균과 최댓값을 함께 표시한다.
    return f"평균 {mean(counts):.1f}개 · 최대 {max(counts)}개"

print(summarize([8, 20, 38, 20]))
```

### TypeScript · 밝은 유성 선별

```typescript
type Meteor = { time: string; magnitude: number };

const bright = (events: Meteor[]) =>
  events.filter(({ magnitude }) => magnitude < 0);

console.log(bright([{ time: "03:17", magnitude: -2.4 }]));
```

### SQL · 시간대별 순위

```sql
SELECT hour, COUNT(*) AS meteors
FROM observations
WHERE confirmed = TRUE
GROUP BY hour
ORDER BY meteors DESC;
```

### JSON · 촬영 설정

```json
{
  "camera": "North-01",
  "exposureSeconds": 12,
  "autoFocus": false,
  "tags": ["meteor", "night", "RAW"]
}
```

### Go · 합계 계산

```go
func total(counts []int) int {
    sum := 0
    for _, count := range counts {
        sum += count
    }
    return sum
}
```

## 문법 모음

**굵게** · *기울임* · ***굵은 기울임*** · ~~취소선~~ · ==형광펜== · `inline code`

아래첨자 H~2~O, CO~2~　/　위첨자 10^3^, m^2^　/　이스케이프 \*별표 그대로\*

> **현장 메모**　03:17에 북쪽 하늘을 길게 가로지르는 유성을 포착했다.
>
> > 같은 궤적이 두 카메라에 잡혀도 한 건으로 센다.

1. 관측 장비 준비
   - 카메라와 삼각대
   - 여분 배터리
2. 촬영 결과 정리
   1. 원본 보관
   2. 관측 기록과 대조

**자동 링크**　https://www.imo.net/  
**참조 링크**　[국제유성기구][imo] · [첫 화면으로](#페르세우스-유성우-관측-노트)

[imo]: https://www.imo.net/

<details>
<summary>HTML 접기와 펼치기 · 여기를 눌러 보세요</summary>

관측 노트의 원본 파일은 <kbd>Ctrl</kbd> + <kbd>O</kbd>로 열 수 있습니다. **접힌 영역 안의 강조**도 확인하세요.

</details>

---

## 통신 흐름

```mermaid
sequenceDiagram
    participant C as 카메라
    participant S as 관측 서버
    participant O as 관측자
    C->>S: 프레임 전송
    S->>S: 궤적 분석
    alt 유성 후보 발견
        S-->>O: 후보 이미지 전달
        O->>S: 관측 확정
    else 궤적 없음
        S-->>C: 다음 촬영
    end
```

[처음으로 돌아가기](#페르세우스-유성우-관측-노트)

[^peak]: 시간대는 한국 표준시 기준이며, 관측자 두 명이 확인한 유성만 집계했습니다.
