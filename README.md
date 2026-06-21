# multi-dash

tmux 패널 + 문서 디렉토리 상태를 실시간으로 보여주는 대시보드.
로컬 에이전트가 주기적으로 tmux pane 캡처와 docs 디렉토리 스캔 결과를 서버에 전송하고,
서버는 SSE로 브라우저에 즉시 반영한다.

## 구조

- `shared/` – 서버/에이전트 공용 타입 (`SnapshotPayload`, `StateResponse` 등)
- `server/` – Fastify 서버 (API 전용). 인메모리 상태, SSE 스트림, CORS
- `agent/` – tmux/docs 수집 후 서버로 전송하는 로컬 에이전트
- `frontend/` – 정적 HTML/JS 대시보드 화면 (빌드 도구 없음). `server`와 별도 origin에서 서빙되며 `config.js`의 `MULTI_DASH_API_URL`로 API 서버 주소를 가리킨다.

## 설치

```bash
npm install
```

## 환경변수 설정

루트의 `.env.example`을 참고해서 `server/.env`, `agent/.env`를 각각 만든다.

```bash
cp .env.example server/.env   # PORT, API_KEY, STALE_THRESHOLD_SECONDS, NODE_ENV, ALLOWED_ORIGINS 부분만 사용
cp .env.example agent/.env    # SERVER_URL, API_KEY, TMUX_SESSION_NAME, DOCS_DIR 등 사용
```

`server/.env`의 `ALLOWED_ORIGINS`는 프론트엔드가 서빙되는 origin을 쉼표로 구분해서 적는다 (기본값 `http://localhost:5173`).

API 키 생성:

```bash
openssl rand -hex 32
```

`server/.env`와 `agent/.env`의 `API_KEY`는 반드시 동일한 값으로 맞춘다.

## 빌드

```bash
npm run build
```

## 실행 (로컬)

서버 (API, `localhost:8080`):

```bash
npm run dev:server
# 또는: npm run build && npm run start:server
```

프론트엔드 (정적 파일 서버, `localhost:5173`):

```bash
npm run dev:frontend
```

에이전트:

```bash
npm run dev:agent
# 또는: cd agent && npm run build && npm run start
```

브라우저에서 `http://localhost:5173` 접속 (frontend는 `frontend/config.js`에 설정된 `http://localhost:8080`의 server API를 cross-origin으로 호출한다).

## Docker (서버만)

```bash
cp .env.example .env   # PORT/API_KEY/STALE_THRESHOLD_SECONDS/NODE_ENV 채우기
docker compose up --build
```

## macOS에서 에이전트 상시 실행 (launchd)

`agent/com.multidash.agent.plist`를 `~/Library/LaunchAgents/`에 복사하고 환경변수를 맞춘 뒤:

```bash
cp agent/com.multidash.agent.plist ~/Library/LaunchAgents/
launchctl load ~/Library/LaunchAgents/com.multidash.agent.plist
```

## API

- `POST /api/snapshot` – 헤더 `X-API-Key`, 바디 `SnapshotPayload`
- `GET /api/state` – 현재 상태 (`StateResponse`), 인증 불필요
- `GET /events` – SSE 스트림 (`event: state`), 인증 불필요
- `GET /healthz` – 헬스체크
