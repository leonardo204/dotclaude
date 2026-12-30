# dotclaude

모델이 좋아질수록 스스로 가벼워지고, 내가 지적한 것은 다시 틀리지 않게 배우는 개인용 Claude Code 하네스다.

Claude가 혼자서도 잘하는 일에는 끼어들지 않는다. 정해진 에이전트나 작업 절차도 없다. 하네스의 각 부품은 맨 Claude와 같은 과제를 풀어 더 나은 결과를 낼 때만 남고, 새 모델이 나오면 이 대결을 다시 한다.

## 설치

Claude Code와 Node.js 20 이상이 필요하다.

```bash
curl -fsSL https://raw.githubusercontent.com/leonardo204/dotclaude/main/install.sh | bash
```

설치 스크립트는 플러그인을 등록하고 자동 업데이트, HUD, 지적에서 배우는 기능을 켠다. 이때 `~/.claude/settings.json`을 고치며, 고치기 전 설정은 `settings.json.dotclaude-backup`으로 남긴다. 이미 쓰던 상태 표시줄이 있으면 HUD는 켜지 않는다.

여러 출처를 훑는 조사 기능은 따로 설치한다.

```bash
claude plugin install dotclaude-research@dotclaude
```

## 하는 일

| 언제 | 무엇을 하나 |
|------|-------------|
| 세션을 시작할 때 | 지금까지 배운 내 규칙과, 이 프로젝트의 지난 세션이 어디서 멈췄는지 알려준다 |
| 대화가 길어져 요약될 때 | 목표, 결정한 이유, 바꾼 파일, 확인하지 못한 것을 요약에 남긴다 |
| 하루에 한 번 | 새로 지적받은 것이 있으면 모든 프로젝트에 적용할 규칙을 찾는다 |
| Claude Code나 모델이 바뀔 때 | 하네스가 아직 도움이 되는지 다시 재고, 필요 없는 부품을 뺀다 |

에이전트를 언제 몇 개 쓸지는 Claude가 정한다.

### 내 지적에서 배운다

Claude Code는 내가 고쳐 준 내용을 프로젝트별로 기억한다. 그래서 다른 프로젝트에서는 같은 지적을 또 하게 된다. dotclaude는 이 기록을 모아 어느 프로젝트에서나 통하는 것만 규칙으로 만든다. 예를 들어 두 저장소에서 "푸시는 SSH로 하라"고 했다면 다음 저장소부터는 말하지 않아도 된다.

규칙이 새로 생기면 세션을 시작할 때 알려준다. 마음에 들지 않으면 `/dotclaude:learned drop 2`처럼 번호로 지운다. 지운 규칙은 다시 만들지 않는다.

기록과 규칙은 내 컴퓨터에만 저장하고 이 저장소에는 올리지 않는다. 규칙을 고를 때는 Claude에게 보내며, 구독 사용량이 조금 쓰인다. 새 지적이 없는 날에는 실행하지 않는다.

### HUD

```
[CC#2.1.358 · dotclaude 2.0.0] | me@example.com Max | ~/work/app (main) | $12.9 (today $1.20) | 5h:38%(3h42m) wk:12%(2d5h) | Opus high | ctx:41% | agents:2
```

왼쪽부터 Claude Code와 dotclaude 버전, 로그인한 계정과 요금제, 폴더와 브랜치, 비용, 5시간·주간 사용 한도와 초기화까지 남은 시간, 모델과 effort, 컨텍스트 사용률, 실행 중인 에이전트 수다. 비용은 HUD를 켠 뒤 이 프로젝트에서 쓴 금액을 정가로 계산한 추정치라서 실제 청구액과 다를 수 있다.

계정은 `.claude.json`에 있는 이메일과 요금제 이름만 읽는다. API 키나 Bedrock 같은 클라우드로 쓰는 중이면 그 이름이 대신 나온다. 토큰을 읽거나 네트워크에 접속하지 않는다. 화면을 공유할 때는 이메일이 보인다는 점에 주의한다.

### 직접 부르는 명령

- `/dotclaude:learned`: 배운 규칙을 보고 지운다. `on`, `off`로 학습을 켜고 끈다
- `/dotclaude:hud on`, `/dotclaude:hud off`: HUD를 켜고 끈다
- `/dotclaude:doctor`: 설치 상태를 점검하고 v1 파일을 정리한다
- `/dotclaude:evolve`: 저장소를 받은 폴더에서 하네스를 다시 재고 고친다

## 하네스는 이렇게 진화한다

```mermaid
flowchart LR
    A[Claude Code 새 버전이나 새 모델] --> B[맨 Claude와 하네스가 같은 과제로 대결]
    B --> C[Claude가 부품을 빼거나 고치거나 새로 만듦]
    C --> D{이전 버전과 재대결, 모든 검사}
    D -->|통과| E[자동으로 합침]
    D -->|탈락| G[Pull Request로 남김]
    E --> F[설치된 곳에 자동 반영]
```

GitHub Actions가 매주 [변경 내역](https://github.com/anthropics/claude-code/blob/main/CHANGELOG.md)과 새 모델을 확인한다. 관련된 변화가 있으면 [bench](bench) 폴더의 과제를 맨 Claude, 하네스 전체, 부품을 하나씩 뺀 하네스로 각각 풀게 한다. 과제는 버그 수정, 기능 추가, 매출 보고서, 스펙 검토, 원인 분석, 대규모 코드 점검처럼 실제 업무를 줄인 것이고, 말이 아니라 결과물을 채점한다.

Claude는 이 점수를 보고 하네스를 고친다. 에이전트나 스킬을 새로 만들 수도 있고 없앨 수도 있다. 아래 조건을 모두 채워야 자동으로 합쳐진다. 하나라도 걸리면 Pull Request로 남겨 사람이 판단하게 한다.

- 수정한 Claude가 보지 못한 과제까지 포함해, 이전 버전보다 점수가 떨어지지 않는다
- 점수가 오르지 않았다면 지시문이 늘거나 비용이 15% 넘게 오르지 않는다
- macOS, Linux, Windows에서 새 테스트와 수정 전 테스트가 모두 통과한다
- 수정에 참여하지 않은 Claude가 따로 검토해 승인한다
- 정해진 폴더 밖의 파일과 기존 과제는 바꾸지 않았다

자동으로 합치는 것을 멈추려면 저장소 변수 `AUTO_MERGE`를 `false`로 둔다. 잘못된 버전이 나갔다면 그 커밋을 되돌리고 버전 번호를 올려 푸시한다. 번호가 그대로면 이미 받은 곳에 반영되지 않는다.

설치한 쪽에서는 세션을 시작하고 첫 메시지를 보내면 Claude Code가 10분 안에 새 버전을 확인해 받는다. 받은 버전은 다음 세션부터 쓰이고, 그때 바뀐 점을 한 번 알려준다. 바로 적용하려면 `/reload-plugins`를 실행한다.

### 2.0.0에서 잰 결과

v1에서 옮겨 온 에이전트 3개, 스킬 2개, 작업 원칙을 이 방법으로 쟀다. 과제 9개를 Opus와 Sonnet으로 풀었는데 맨 Claude와 사실상 동점이었고, 에이전트는 한 번도 쓰이지 않았다. 그래서 모두 뺐다.

과제가 대부분 쉬워 만점에 가까웠다. 하네스가 도움이 될 더 어려운 업무가 있는지는 과제를 늘려 가며 확인해야 한다.

### 저장소에서 한 번 해 둘 설정

1. 내 컴퓨터에서 `claude setup-token`을 실행하고, 나온 값을 저장소의 **Settings → Secrets and variables → Actions**에 `CLAUDE_CODE_OAUTH_TOKEN`으로 넣는다. 토큰은 1년 뒤 만료되므로 그때 다시 만든다.
2. **Settings → Actions → General**에서 **Allow GitHub Actions to create and approve pull requests**를 켠다.

토큰이 없으면 수정안 대신 검토할 변경 목록을 이슈로 올린다.

## v1에서 옮기기

v1은 프로젝트마다 `.claude/`에 파일을 복사했다. v2와 함께 두면 훅이 양쪽에서 모두 실행되므로 정리해야 한다.

v2를 설치하고 `/dotclaude:doctor`를 실행한 뒤 정리할 폴더를 알려주면 된다. 먼저 계획을 보여주고, 동의하면 파일을 `.claude/.dotclaude-v1-backup/`으로 옮긴다. 직접 만든 에이전트, 훅, 권한 설정은 건드리지 않는다.

v2에서 없어진 기능은 다음과 같다.

| v1 | v2 |
|----|----|
| 컨텍스트 DB | Claude Code의 자동 기억과 지난 세션 이어받기로 대신한다 |
| 에이전트 7개 | Claude가 필요할 때 직접 만들어 쓴다 |
| `/dotclaude-init`, `/dotclaude-update` | 필요 없다 |
| HUD | 그대로 있다. 로그인 토큰으로 사용량을 조회하던 수집기와 모델별 단가표는 없앴다 |
| 텔레그램 알림 | 없앴다 |

## 제거

먼저 `/dotclaude:hud off`로 HUD를 끈 뒤 실행한다.

```bash
claude plugin uninstall dotclaude@dotclaude
claude plugin marketplace remove dotclaude
```

## 고치기

규칙은 [CLAUDE.md](CLAUDE.md)에 있다. 테스트는 `node --test`로 돌린다.
