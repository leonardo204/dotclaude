# dotclaude

**한국어** | [English](README.en.md)

Claude Code를 쓰면서 지적한 내용을 기억해 두었다가, 다른 프로젝트에서도 똑같이 지키게 해 주는 플러그인입니다. 한 번만 설치하면 모든 프로젝트에 적용되고, 업데이트도 자동으로 됩니다.

Claude가 원래 잘하는 일에는 관여하지 않습니다. 작업 절차를 강요하거나 정해진 에이전트를 쓰게 하지 않습니다. 어떤 기능이든 써 봤을 때 결과가 실제로 좋아져야 넣고, 새 모델이 나와서 필요 없어지면 뺍니다.

## 설치

Claude Code와 Node.js 20 이상이 필요합니다.

```bash
curl -fsSL https://raw.githubusercontent.com/leonardo204/dotclaude/main/install.sh | bash
```

자동 업데이트, 상태 표시줄(HUD), 규칙 학습이 함께 켜집니다. 설치할 때 `~/.claude/settings.json`을 수정하며, 원래 파일은 같은 폴더에 `settings.json.dotclaude-backup`으로 남겨 둡니다. 이미 쓰고 있는 상태 표시줄이 있으면 바꾸지 않습니다.

여러 자료를 찾아 비교하는 조사 기능은 따로 설치합니다.

```bash
claude plugin install dotclaude-research@dotclaude
```

## 주요 기능

### 한 번 지적한 내용은 다른 프로젝트에서도 지킵니다

Claude Code는 사용자가 고쳐 준 내용을 프로젝트마다 따로 기억합니다. 그래서 프로젝트를 옮기면 같은 말을 또 해야 합니다.

dotclaude는 하루에 한 번 이 기록을 확인하고, 어느 프로젝트에나 해당하는 내용만 골라 공통 규칙으로 만듭니다. 예를 들어 "GitHub에는 SSH로 푸시해 달라"고 한 적이 있으면 새 저장소에서도 SSH 주소를 씁니다.

새 규칙이 생기면 다음 세션을 시작할 때 알려 줍니다. 필요 없는 규칙은 `/dotclaude:learned drop 2`처럼 번호로 지웁니다. 한 번 지운 규칙은 다시 만들지 않습니다.

기록과 규칙은 내 컴퓨터에만 저장됩니다. 규칙을 고르는 일은 Claude가 하기 때문에 구독 사용량이 조금 듭니다. 새로 지적한 내용이 없으면 실행하지 않습니다.

### 지난번에 하던 일을 이어서 합니다

새 세션을 열면 같은 프로젝트에서 마지막으로 어디까지 했는지 Claude에게 알려 줍니다. 7일이 지난 내용은 전달하지 않습니다.

대화가 길어져 자동으로 요약될 때는 목표, 결정한 내용과 이유, 수정한 파일, 아직 확인하지 못한 부분이 빠지지 않게 합니다.

### 상태 표시줄에서 사용량을 바로 봅니다

```
[CC#2.1.358 · dotclaude 2.0.0] | me@example.com Max | ~/work/app (main) | $12.9 (today $1.20) | 5h:38%(3h42m) wk:12%(2d5h) | Opus high | ctx:41% | agents:2
```

| 표시 | 내용 |
|------|------|
| `CC#2.1.358 · dotclaude 2.0.0` | Claude Code와 dotclaude 버전 |
| `me@example.com Max` | 로그인한 계정과 요금제 |
| `~/work/app (main)` | 현재 폴더와 Git 브랜치 |
| `$12.9 (today $1.20)` | 이 프로젝트에서 쓴 금액과 오늘 쓴 금액 |
| `5h:38%(3h42m) wk:12%(2d5h)` | 5시간·주간 한도 사용률과 초기화까지 남은 시간 |
| `Opus high` | 모델과 effort |
| `ctx:41%` | 컨텍스트 사용률 |
| `agents:2` | 실행 중인 에이전트 수 |

금액은 상태 표시줄을 켠 뒤부터 정가로 계산한 값이라 실제 청구액과 다를 수 있습니다. API 키나 Bedrock 등을 쓰고 있으면 계정 대신 그 이름이 나옵니다.

로그인 토큰을 읽거나 외부에 접속하지 않습니다. 다만 이메일이 그대로 보이므로 화면을 공유할 때는 주의해 주세요.

## 명령어

| 명령어 | 설명 |
|--------|------|
| `/dotclaude:learned` | 학습한 규칙을 봅니다. `drop 번호`로 지우고, `on`과 `off`로 학습을 켜고 끕니다 |
| `/dotclaude:hud on`, `/dotclaude:hud off` | 상태 표시줄을 켜고 끕니다 |
| `/dotclaude:doctor` | 설치 상태를 점검하고 v1에서 남은 파일을 정리합니다 |
| `/dotclaude:evolve` | dotclaude 저장소에서 성능을 다시 측정하고 개선합니다 |

## 업데이트

새 버전은 Claude Code가 자동으로 받습니다. 세션에서 첫 메시지를 보내고 10분 안에 확인하며, 받은 버전은 다음 세션부터 적용됩니다. 바로 쓰고 싶으면 `/reload-plugins`를 실행하세요. 버전이 바뀌면 달라진 점을 한 번 알려 줍니다.

### 새 모델이 나오면 다시 측정합니다

GitHub Actions가 매주 Claude Code의 [변경 내역](https://github.com/anthropics/claude-code/blob/main/CHANGELOG.md)과 새 모델을 확인합니다. dotclaude와 관련된 변경이 있으면 다음 순서로 진행합니다.

1. [bench](bench) 폴더의 과제를 dotclaude를 켠 상태와 끈 상태에서 각각 실행하고 결과물을 채점합니다. 버그 수정, 기능 추가, 매출 보고서 작성, 문서 검토 같은 과제가 들어 있습니다.
2. Claude가 점수를 보고 필요한 기능은 추가하고, 도움이 안 되는 기능은 뺍니다.
3. 이전 버전과 같은 과제로 다시 비교합니다. 이때는 2번에서 보여 주지 않은 과제도 함께 풉니다.
4. 아래 조건을 모두 만족하면 자동으로 배포합니다. 하나라도 만족하지 못하면 Pull Request로 남겨 두고 사람이 결정합니다.

배포 조건은 다음과 같습니다.

- 점수가 이전 버전보다 떨어지지 않아야 합니다.
- 점수가 그대로라면 Claude에게 주는 지시문이 늘거나 비용이 15% 넘게 오르면 안 됩니다.
- macOS, Linux, Windows에서 테스트를 모두 통과해야 합니다.
- 수정에 참여하지 않은 Claude가 변경 내용을 검토하고 승인해야 합니다.
- 허용된 파일만 수정해야 하고, 기존 과제는 바꾸면 안 됩니다.

### 지금까지 측정한 결과

v1에서 쓰던 방식대로 에이전트 3개와 스킬 2개, 작업 원칙을 넣고 과제 9개를 Opus와 Sonnet으로 실행했습니다. 점수는 dotclaude 없이 실행했을 때와 거의 같았고, 에이전트는 한 번도 쓰이지 않았습니다. 그래서 2.0.0에서는 모두 뺐습니다.

다만 과제가 쉬운 편이라 대부분 만점에 가까웠습니다. 더 어려운 작업에서도 같은 결과가 나오는지는 아직 확인하지 못했습니다.

## v1에서 옮기기

v1은 프로젝트마다 `.claude/` 폴더에 파일을 복사하는 방식이었습니다. 이 파일이 남아 있으면 v1과 v2가 동시에 실행되므로 정리해야 합니다.

v2를 설치한 다음 `/dotclaude:doctor`를 실행하고 정리할 폴더를 알려 주세요. 무엇을 옮길지 먼저 보여 주고, 동의하면 `.claude/.dotclaude-v1-backup/`으로 옮깁니다. 직접 만든 에이전트나 훅, 권한 설정은 그대로 둡니다.

| v1 | v2 |
|----|----|
| 컨텍스트 DB | Claude Code의 자동 기억과 세션 이어 하기로 바꿨습니다 |
| 에이전트 7개 | 없앴습니다. 필요하면 Claude가 직접 만들어 씁니다 |
| `/dotclaude-init`, `/dotclaude-update` | 더 이상 필요 없습니다 |
| HUD | 계속 쓸 수 있습니다. 로그인 토큰은 더 이상 읽지 않습니다 |
| 텔레그램 알림 | 없앴습니다 |

v1 코드는 [`v1-final`](https://github.com/leonardo204/dotclaude/tree/v1-final) 태그에 있습니다.

## 삭제

`/dotclaude:hud off`로 상태 표시줄을 먼저 끈 다음 실행하세요.

```bash
claude plugin uninstall dotclaude@dotclaude
claude plugin marketplace remove dotclaude
```

## 저장소를 직접 운영하려면

포크해서 쓰거나 자동 개선 기능을 직접 돌리려면 두 가지를 설정해야 합니다.

1. 내 컴퓨터에서 `claude setup-token`을 실행하고, 나온 토큰을 저장소의 **Settings → Secrets and variables → Actions**에 `CLAUDE_CODE_OAUTH_TOKEN`으로 등록합니다. 토큰은 1년 뒤에 만료됩니다.
2. **Settings → Actions → General**에서 **Allow GitHub Actions to create and approve pull requests**를 켭니다.

측정과 수정에는 토큰을 만든 계정의 구독 사용량이 듭니다. 토큰을 등록하지 않으면 검토할 변경 내역만 이슈로 올라옵니다.

자동 배포를 멈추려면 저장소 변수 `AUTO_MERGE`를 `false`로 설정하세요. 잘못된 버전이 배포됐을 때는 해당 커밋을 되돌리고 버전 번호를 올려서 푸시해야 합니다. 번호가 그대로면 이미 설치한 곳에는 반영되지 않습니다.

개발 규칙은 [CLAUDE.md](CLAUDE.md)에 있고, 테스트는 `node --test`로 실행합니다.
