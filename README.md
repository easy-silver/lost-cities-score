# Lost Cities Score (로스트 시티 점수 계산기)

보드게임 로스트 시티의 점수 계산을 자동화하고,
두 플레이어의 게임 진행 상태를 실시간으로 공유하기 위한 모바일 웹 서비스입니다.

## 프로젝트 배경

보드게임 플레이 중 원정대별 카드 점수, 투자 배율,
보너스 점수를 수작업으로 계산하는 불편함을 해결하기 위해 제작했습니다.

## 주요 기능

- 원정대별 카드 점수 및 투자 배율 자동 계산
- 상대방이 선택한 카드 및 투자 카드 잠금 표시
- 보너스 점수 관리 및 최종 결과 비교
- 한 기기에서 두 플레이어의 점수를 관리하는 혼자 입력 모드
- Firebase 기반 2인 실시간 점수 동기화
- 방 코드 및 URL 공유를 통한 게임 참여
- localStorage 기반 게임방 세션 복구
- PWA 기반 모바일 홈 화면 설치

## AI 활용 개발 방식

Claude Code를 활용하여 개인적인 불편함을 실제 서비스로 구현했습니다.

- 사용자 요구사항 및 게임 규칙 구조화
- 사용자 흐름 및 모바일 중심 UI 설계
- 기능 구현, 코드 리뷰, 리팩터링 및 디버깅
- 프로덕션 빌드 및 Vercel 배포

백엔드 개발 경험을 기반으로 AI 코딩 에이전트를 활용하여
프론트엔드 개발부터 서비스 배포까지 개발 범위를 확장했습니다.

## 기술 스택

- React
- Vite
- Firebase Realtime Database
- PWA (Progressive Web App)
- Vercel
- Claude Code

## 프로젝트 문서

- [제품 요구사항 정의서 (PRD)](./PRD.md)

## 실행 방법

1. 의존성 설치

   ```bash
   npm install
   ```

2. 프로젝트 루트에 `.env.local` 파일 생성

   ```env
   VITE_FIREBASE_API_KEY=
   VITE_FIREBASE_AUTH_DOMAIN=
   VITE_FIREBASE_DATABASE_URL=
   VITE_FIREBASE_PROJECT_ID=
   VITE_FIREBASE_STORAGE_BUCKET=
   VITE_FIREBASE_MESSAGING_SENDER_ID=
   VITE_FIREBASE_APP_ID=
   ```

3. 개발 서버 실행

   ```bash
   npm run dev
   ```

## 프로젝트 상태

실제 배포까지 경험한 개인 프로젝트입니다.

현재 Firebase 보안 정책으로 인해 실시간 게임방 기능은
사용할 수 없는 상태이며, 사용자 인증 및 참여자별 접근 권한
관리를 향후 개선 과제로 남겨두었습니다.