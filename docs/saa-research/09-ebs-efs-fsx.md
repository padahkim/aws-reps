# 9. EBS · EFS · FSx (자료 조사, 확인일 2027-01-01)

관련 과제: 2.1 · 3.1 · 4.1. 가이드는 객체·파일·블록 구분과 HDD·SSD 볼륨 유형을 명시한다.

## ① 핵심 개념
1. **블록 스토리지(EBS)**: EC2에 붙이는 가상 디스크. OS 부팅과 데이터베이스에 쓴다. 기본 볼륨은 만든 가용 영역(AZ) 안에서만 붙는다.
2. **파일 스토리지(EFS, FSx)**: 여러 서버가 같은 폴더를 동시에 마운트해 쓰는 저장소.
3. **객체 스토리지(S3)**: API로 통째로 올리고 내리는 저장소(섹션 5).
4. **SSD와 HDD 볼륨**: SSD는 작은 읽기·쓰기를 자주(IOPS: 초당 입출력 횟수), HDD는 큰 데이터를 연달아(처리량: 초당 MB).
5. **EBS 스냅샷**: 바뀐 블록만 저장하는 증분 백업. 같은 리전의 어느 AZ에서든 복원하고 다른 리전으로 복사할 수 있다.
6. **EFS**: 용량을 미리 정하지 않는 Linux용 NFS 공유 폴더. Regional 유형은 여러 AZ에 저장한다.
7. **FSx**: 기존 파일 시스템 4종(Windows File Server, Lustre, NetApp ONTAP, OpenZFS)의 관리형 버전.
8. **인스턴스 스토어**: EC2 물리 서버에 달린 임시 디스크. 빠르지만 중지·종료하면 데이터가 사라진다.

## ② 이런 요구면 이 선택
| 요구 | 선택 |
|---|---|
| 일반 용도, 부팅 디스크, 중간 규모 DB | gp3 |
| 지연에 민감하고 IOPS가 매우 높은 핵심 DB | io2 |
| 로그·빅데이터를 순차 처리, 저렴하게 | st1(처리량 최적화 HDD) |
| 드물게 읽는 순차 데이터, EBS 중 최저가 | sc1(콜드 HDD) |
| 잃어도 되는 캐시·임시 파일, 최고 속도 | 인스턴스 스토어 |
| 여러 AZ의 Linux 서버가 파일 공유 | EFS Regional |
| 공유 파일 중 오래된 것의 비용 절감 | EFS 수명 주기(IA, Archive) |
| Windows 파일 서버 이전, 공유 폴더(SMB) + Active Directory | FSx for Windows File Server |
| HPC·기계 학습, S3 데이터를 고속 처리 | FSx for Lustre(임시 처리면 scratch: 복제 없음, 장기 보관이면 persistent) |
| NetApp 이전, 또는 NFS·SMB·iSCSI를 함께 | FSx for NetApp ONTAP |
| ZFS 등 Linux 파일 서버 이전 | FSx for OpenZFS |
| 볼륨을 다른 AZ·리전으로 옮기기 | 스냅샷 → (리전이면 복사) → 새 볼륨 |

## ③ 헷갈리는 짝
- **EBS와 EFS**: 서버 한 대의 디스크면 EBS, 여러 서버의 공유 폴더면 EFS.
- **EFS와 FSx for Windows**: NFS·Linux는 EFS, SMB·Windows는 FSx. EFS는 Windows EC2를 지원하지 않는다.
- **gp3와 io2**: 둘 다 SSD. 더 높은 IOPS·내구성, 일관된 1밀리초 미만 지연이 필요할 때만 io2.
- **st1·sc1과 부팅 볼륨**: HDD는 부팅 디스크로 쓸 수 없다.
- **Multi-Attach와 Multi-AZ 볼륨**: 앞은 같은 AZ의 여러 인스턴스에 동시 연결(io1·io2 계열, 최대 16대), 뒤는 두 AZ에 동기 복제하고, 장애 때 사용자가 API로 전환한다(자동 전환 아님). 일반 공유 폴더가 필요하면 둘 다 아니고 EFS.

## ④ 꼭 필요한 수치
- 최대 IOPS: gp3 80,000, io2 256,000, st1 500, sc1 250. 외우기보다 SSD와 HDD의 자릿수 차이를 본다. gp3 16,000은 구버전 수치(gp2는 지금도 16,000). [볼륨 유형](https://docs.aws.amazon.com/ebs/latest/userguide/ebs-volume-types.html)
- 내구성: gp3 99.8~99.9%, io2 99.999%. (같은 문서)
- 2026-11 출시 **EBS Multi-AZ 볼륨**(gp3·io2): RPO 0, 전환은 직접 호출해야 시작되며 10초 미만 완료를 목표로 설계. "EBS는 무조건 단일 AZ"라고 쓰지 않는다. [발표](https://aws.amazon.com/about-aws/whats-new/2026/11/ebs-multi-az-volumes/) · [문서](https://docs.aws.amazon.com/ebs/latest/userguide/ebs-multi-az-volumes.html)
- EFS 기본 권장 수명 주기: 30일 미접근 → IA, 90일 → Archive. [FAQ](https://aws.amazon.com/efs/faq/)
- FSx for Lustre는 단일 AZ 배포, 나머지 3종은 다중 AZ 가능. [FSx 선택](https://aws.amazon.com/fsx/when-to-choose-fsx/)
- 근거: [스냅샷](https://docs.aws.amazon.com/ebs/latest/userguide/ebs-snapshots.html) · [Multi-Attach](https://docs.aws.amazon.com/ebs/latest/userguide/ebs-volumes-multi.html) · [EFS](https://docs.aws.amazon.com/efs/latest/ug/whatisefs.html) · [Lustre 배포 유형](https://aws.amazon.com/fsx/lustre/faqs/) · [인스턴스 스토어](https://repost.aws/knowledge-center/instance-store-vs-ebs)

## ⑤ 빼도 되는 것
gp2 버스트 크레딧, io1, magnetic, Adaptive Volumes(gp3a·io2a: 저장 용량을 쓴 만큼만 과금하는 새 유형, 이름만), RAID, 빠른 스냅샷 복원, TRIM·NVMe 예약, EFS 성능·처리량 모드 상세, FSx 성능표, SnapMirror·FlexCache.

## ⑥ 실습 아이디어
EBS 볼륨의 스냅샷을 떠 다른 AZ에서 새 볼륨으로 복원하고, EFS를 두 AZ의 EC2에 마운트해 같은 파일이 보이는지 비교한다.

## ⑦ 미확인
- Multi-AZ 볼륨과 gp3 80,000 IOPS가 시험에 언제 반영되는지 확인하지 못했다. 현행 사실과 "기본은 단일 AZ"를 함께 적기를 권장.

## 검수 기록 (2027-01-01)
고친 것(전 → 후, 근거)
- Multi-AZ 볼륨 "장애 시 전환" → 사용자가 FailoverVolumes API를 불러야 전환되며 자동이 아님(두 곳). https://docs.aws.amazon.com/ebs/latest/userguide/ebs-multi-az-volumes.html
- Lustre 행에 빠져 있던 scratch·persistent 구분 추가. https://aws.amazon.com/fsx/lustre/faqs/
- FSx for Windows 행에 "Windows 파일 서버 이전" 조건 추가. SMB + Active Directory만으로는 ONTAP도 답이 된다. https://aws.amazon.com/fsx/when-to-choose-fsx/
- Adaptive Volumes "쓴 만큼만 과금" → 저장 용량만 해당, IOPS·처리량은 따로 과금. https://docs.aws.amazon.com/ebs/latest/userguide/ebs-volume-types.html

확인하지 못한 것: ⑦의 시험 반영 시점.
