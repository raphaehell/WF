# 새벽섬 원정기
2G폰 감성의 세로형 도트 액션 RPG (HTML5, 설치 없음)

## 실행
    python3 -m http.server 8000 --directory ~/Desktop/WF
브라우저에서 http://localhost:8000 접속. 휴대폰은 같은 와이파이에서 http://<맥 IP>:8000

## 조작
- 화면 드래그: 이동 / 공격 버튼: 연속 공격 / 하단 원: 스킬 / NPC 터치: 대화
- PC: 방향키, Space, 1~6, Q(물약), Esc(메뉴), Enter(대화)

## 파일
- js/data.js : 스킬, 아이템, 몬스터, 맵, 퀘스트 (밸런스 수정은 여기서)
- js/art.js : 도트 그림 / js/audio.js : 음악, 효과음
- js/game.js : 전투, 맵, 렌더링 / js/ui.js : 대화, 메뉴, 버튼
