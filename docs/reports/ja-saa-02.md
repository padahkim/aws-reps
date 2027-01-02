# SAA 02 일본어판 독립 풀이 기록

한국어 원문 기준 커밋은 `e7d7ddd`다. 대화 이력을 공유하지 않는 별도 AI에 일본어 사전을 적용한 문제만 전달했다. 실습에서는 방문객 정보, 요청, 제출 서류와 선택 가능한 창구만, 복습에서는 지문, 질문과 선택지만 제공했다. 내부 문항 ID, 정답, 채점 근거, 해설과 힌트는 제외했다. 아래 ID는 채점 후 대조를 위해 붙였다.

## 출입 심사대 27/27

[실습 데이터](../../content/labs/saa-02-gate/data.js)의 판정과 근거를 함께 비교했다. 서류 번호와 행 번호는 0부터 센다. `none`은 필요한 허용이 빠진 경우, `card`는 신분증이나 입장권, `p`는 상담 구절이다.

| 문항 | 독립 판정 | 고른 근거 | 정답표 대조 |
| --- | --- | --- | --- |
| 1. `read-ok` | allow | `0-0` | 일치 |
| 2. `wrong-action` | deny | `none` | 일치 |
| 3. `wrong-resource` | deny | `none` | 일치 |
| 4. `group` | allow | `1-0` | 일치 |
| 5. `explicit-deny` | deny | `0-1` | 일치 |
| 6. `deny-not-matching` | allow | `0-0` | 일치 |
| 7. `bucket-policy` | allow | `1-0` | 일치 |
| 8. `role-valid` | allow | `0-0` | 일치 |
| 9. `role-expired` | deny | `card` | 일치 |
| 10. `trust-missing` | deny | `none` | 일치 |
| 11. `mfa-missing` | deny | `0-1` | 일치 |
| 12. `mfa-done` | allow | `0-0` | 일치 |
| 13. `root` | allow | `card` | 일치 |
| 14. `cross-one-side` | deny | `none` | 일치 |
| 15. `cross-both` | allow | `0-0,1-1` | 일치 |
| 16. `cross-other-side` | deny | `none` | 일치 |
| 17. `cross-role` | allow | `0-0,1-0` | 일치 |
| 18. `scp-no-grant` | deny | `none` | 일치 |
| 19. `scp-both` | allow | `0-0,1-0` | 일치 |
| 20. `scp-deny` | deny | `1-1` | 일치 |
| 21. `scp-root` | deny | `0-1` | 일치 |
| 22. `scp-management` | allow | `0-0` | 일치 |
| 23. `desk-sso` | IAM Identity Center | `p1` | 일치 |
| 24. `desk-tower` | Control Tower | `p2` | 일치 |
| 25. `desk-scp` | SCP | `p1` | 일치 |
| 26. `desk-role` | クロスアカウントロール | `p1` | 일치 |
| 27. `desk-ad` | AD Connector | `p1` | 일치 |

19번은 권한을 부여한 행과 상한을 확인한 행을 구분해 두 행을 모두 짚었다. 24번은 자동 구축이라는 단서로 두 번째 후보인 `p2`를 골랐다. 27번은 저장하지 않는다는 `p1`을 고르고 사내 디렉터리라는 `p0`도 문맥에 필요하다고 봤다. 두 문항 모두 복수의 근거 중 하나를 인정한다.

## 출퇴근 복습 16/16

[복습 원본](../../content/reviews/saa-02-commute.ts)의 각 문항에서 선택지를 선언 순서대로 A, B, C로 표시했다. 실제 화면에서는 순서가 섞인다. 표는 독립 풀이에서 고른 문자와 그에 대응하는 원본 선택지 키를 함께 적었다.

| 문항 | 기본 조건 | 변경 조건 |
| --- | --- | --- |
| `iam-1` | A · `group` 일치 | B · `role` 일치 |
| `iam-2` | B · `deny` 일치 | A · `none` 일치 |
| `iam-3` | A · `nothing` 일치 | B · `user` 일치 |
| `iam-4` | A · `cond` 일치 | B · `always` 일치 |
| `iam-5` | A · `role` 일치 | C · `sso` 일치 |
| `iam-6` | A · `scp` 일치 | B · `user` 일치 |
| `iam-7` | A · `mgmt` 일치 | B · `mroot` 일치 |
| `iam-8` | A · `tower` 일치 | B · `adc` 일치 |
