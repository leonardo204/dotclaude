# dotclaude

**한국어** | [English](README.en.md)

[![CI](https://github.com/leonardo204/dotclaude/actions/workflows/ci.yml/badge.svg)](https://github.com/leonardo204/dotclaude/actions/workflows/ci.yml) [![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

Claude에게 한 번 지적한 내용을 모든 프로젝트에서 지키게 해 주는 Claude Code 플러그인입니다.

- **규칙 학습:** 프로젝트마다 했던 지적을 모아 공통 규칙으로 만듭니다.
- **이어 하기:** 지난 세션에서 하던 일을 새 세션에 알려 줍니다.
- **상태 표시줄:** 사용량, 비용, 모델, 버전을 한 줄로 보여 줍니다.
- **자동 업데이트:** 새 버전을 알아서 받습니다. 새 모델이 나오면 성능을 다시 측정해 필요 없는 기능을 뺍니다.

## 목차

[설치](#설치) · [v1에서 옮기기](#v1에서-옮기기) · [기능](#기능) · [명령어](#명령어) · [업데이트](#업데이트) · [직접 운영하기](#직접-운영하기) · [삭제](#삭제) · [라이선스](#라이선스)

## 설치

Claude Code와 Node.js 20 이상이 필요합니다.

```bash
curl -fsSL https://raw.githubusercontent.com/leonardo204/dotclaude/main/install.sh | bash
```

Claude Code를 새로 열면 바로 쓸 수 있습니다. 기존 설정은 `~/.claude/settings.json.dotclaude-backup`에 백업됩니다.

자료 조사 기능이 필요하면 추가로 설치하세요.

```bash
claude plugin install dotclaude-research@dotclaude
```

## v1에서 옮기기

v1 파일이 남아 있으면 v1과 v2가 함께 실행됩니다. 아래 순서로 정리해 주세요.

1. 위의 설치 명령을 실행합니다. v1을 먼저 지울 필요는 없습니다.
2. Claude Code를 새로 열고, 프로젝트가 모여 있는 폴더를 지정해 실행합니다.

   ```
   /dotclaude:doctor ~/work
   ```

3. 정리할 목록을 확인하고 동의합니다. 홈 폴더(`~/.claude`)와 지정한 폴더 아래의 프로젝트를 모두 찾아 줍니다.
4. 열려 있던 Claude Code를 모두 다시 시작합니다.

파일은 지우지 않고 각 `.claude/.dotclaude-v1-backup/` 폴더로 옮깁니다. 되돌리려면 이 폴더의 파일을 원래 위치로 옮기세요. `CLAUDE.md`에 남은 v1 지침은 수정안을 보여 준 뒤 동의를 받고 고칩니다.

### 달라진 점

| v1 | v2 |
|----|----|
| `/dotclaude-init`, `/dotclaude-update` | 필요 없습니다. 한 번 설치하면 모든 프로젝트에 적용됩니다 |
| 에이전트 7개 | 없앴습니다. 필요하면 Claude가 직접 만들어 씁니다 |
| 컨텍스트 DB | Claude Code의 자동 기억과 이어 하기를 씁니다. 기존 DB는 백업 폴더에 남습니다 |
| HUD | 계속 쓸 수 있습니다. 비용은 새로 집계합니다 |
| 텔레그램 알림 | 없앴습니다 |

v1 코드는 [`v1-final`](https://github.com/leonardo204/dotclaude/tree/v1-final) 태그에 있습니다.

## 기능

### 규칙 학습

하루에 한 번, Claude Code가 프로젝트별로 기억한 지적을 확인해 어디서나 통하는 것만 규칙으로 만듭니다. 새 규칙은 다음 세션을 시작할 때 알려 줍니다.

> 예: "GitHub에는 SSH로 푸시해 줘"라고 한 적이 있으면, 새 저장소에서도 SSH 주소를 씁니다.

- 필요 없는 규칙은 `/dotclaude:learned drop 번호`로 지웁니다. 지운 규칙은 다시 만들지 않습니다.
- 기록과 규칙은 내 컴퓨터에만 저장합니다.
- 새로 지적한 내용이 있을 때만 구독 사용량을 조금 씁니다.

### 이어 하기

최근 7일 안에 하던 일이 있으면 새 세션에 알려 줍니다. 긴 대화가 요약될 때는 목표, 결정한 이유, 수정한 파일, 확인하지 못한 내용이 남게 합니다.

### 상태 표시줄

```
[CC#2.1.358 · dotclaude 2.0.1] | me@example.com Max | ~/work/app (main) | $12.9 (today $1.20) | 5h:38%(3h42m) wk:12%(2d5h) | Opus high | ctx:41% | agents:2
```

| 표시 | 내용 |
|------|------|
| `me@example.com Max` | 로그인한 계정과 요금제 |
| `$12.9 (today $1.20)` | 이 프로젝트에서 쓴 금액과 오늘 쓴 금액(정가 기준 추정) |
| `5h` / `wk` | 5시간·주간 한도 사용률과 초기화까지 남은 시간 |
| `ctx` | 컨텍스트 사용률 |
| `agents` | 실행 중인 에이전트 수 |

이메일이 보이므로 화면을 공유할 때 주의하세요. 로그인 토큰은 읽지 않습니다.

## 명령어

| 명령어 | 설명 |
|--------|------|
| `/dotclaude:learned` | 규칙을 보고 지웁니다. `on`, `off`로 학습을 켜고 끕니다 |
| `/dotclaude:hud on`, `/dotclaude:hud off` | 상태 표시줄을 켜고 끕니다 |
| `/dotclaude:doctor [폴더]` | 설치 상태를 점검하고 v1 파일을 정리합니다 |
| `/dotclaude:evolve` | 이 저장소에서 성능을 측정하고 개선합니다 |

## 업데이트

새 버전은 자동으로 받아 다음 세션부터 적용합니다. 바로 쓰려면 `/reload-plugins`를 실행하세요.

새 버전은 이렇게 만듭니다.

```mermaid
flowchart LR
    A[새 모델 또는<br>Claude Code 변경] --> B[dotclaude가 있을 때와<br>없을 때 성능 비교]
    B --> C[Claude가<br>기능 추가·수정·삭제]
    C --> D{이전 버전과 비교<br>테스트·검토}
    D -->|통과| E[자동 배포]
    D -->|실패| F[PR로 남기고<br>사람이 결정]
```

매주 확인하고, 관련된 변경이 있을 때만 실행합니다. 성능은 [bench](bench) 폴더의 과제로 측정합니다. 점수가 떨어지거나, 점수는 그대로인데 비용이나 지시문이 늘면 배포하지 않습니다.

2.0.0에서 고정 에이전트와 작업 절차를 뺀 것도 측정 결과에 따른 것입니다. 과제 9개를 Opus와 Sonnet으로 실행했을 때 점수가 거의 같았습니다. 다만 쉬운 과제가 많아 어려운 작업에서도 같은지는 더 확인해야 합니다.

## 직접 운영하기

포크한 저장소에서 자동 개선을 돌리려면 두 가지를 설정하세요.

1. `claude setup-token`으로 만든 토큰을 **Settings → Secrets and variables → Actions**에 `CLAUDE_CODE_OAUTH_TOKEN`으로 등록합니다. 1년 뒤 만료됩니다.
2. **Settings → Actions → General**에서 **Allow GitHub Actions to create and approve pull requests**를 켭니다.

| 하고 싶은 일 | 방법 |
|--------------|------|
| 자동 배포 멈추기 | 저장소 변수 `AUTO_MERGE`를 `false`로 설정합니다 |
| 잘못된 버전 되돌리기 | 커밋을 되돌리고 버전 번호를 올려 푸시합니다 |
| 테스트 | `node --test` |

개발 규칙은 [CLAUDE.md](CLAUDE.md)에 있습니다.

## 삭제

먼저 `/dotclaude:hud off`로 상태 표시줄을 끈 다음 실행하세요.

```bash
claude plugin uninstall dotclaude@dotclaude
claude plugin marketplace remove dotclaude
```

## 라이선스

[MIT](LICENSE)
