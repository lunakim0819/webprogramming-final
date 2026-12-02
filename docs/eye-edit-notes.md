# 눈 수정 피드백과 제작 기록

## 발견한 문제
- V4는 생성한 눈꺼풀의 바깥 사각형을 임의 사각형으로 비균일 확대했습니다. 눈꼬리 좌표와 기울기가 달라졌습니다.
- 원래 열린 눈의 윗속눈썹이 남아 새 닫힌 눈과 이중 윤곽을 만들었습니다.
- 기존 stage는1920×1080이고 페이지 전체가 축소되어 실제1920×911설계와 달랐습니다.
- 초반 네 눈이 시간차로 자동 등장하여 사용자가 각 단계를 충분히 볼 수 없었습니다.

## 수정
- 원본 파츠를 참조한 생성 이미지의 닫힘 상태를 제작했습니다. 기본 이미지 생성/편집 기능을 사용했습니다.
- 불변 주변부의 SIFT 특징점과 affine 정합으로 원래 캔버스에 등록했습니다. 알파 bbox 기반 눈꺼풀 늘이기는 제거했습니다.
- 기존 열린 속눈썹까지 포함한 상태 프레임을 사용합니다. 원본과 생성 프레임은 같은 파츠 래퍼에서 움직입니다.
- 실제 stage1920×911와 원본 아트 좌표계를 분리했습니다.
- 인트로는0=문구,1=아래눈,2=왼쪽눈,3=오른쪽위눈,4=소녀작은눈,5=전체그림. 클릭만 단계를 바꿉니다.

## 이미지 생성 공통 프롬프트
Use case: precise-object-edit. Edit target: the supplied image is an EXACT registered animation frame. Create ONE CLOSED-EYE state of this same image. Do not isolate an eye, do not create a standalone eyelid patch. Keep full supplied crop canvas with same aspect ratio, same composition and unchanged borders. Preserve original collage pixels, colors, print texture, contours and object positions wherever possible. This is a blink frame, not a redesign. No visible iris or sclera within the one closed eye. A real resting CLOSED eyelid with a SINGLE lash line, NO second outline at the previous open position, NO almond-shaped skin sticker. No resizing, recentering, new background, zoom, text or white border. Preserve original ragged screen-print textures and surrounding clutter EXACTLY. Output same framing/aspect ratio as input, highest quality.

각 파츠 추가 지시:
- eye_left: keep pink border, yellow/pink orbital ribbons, blue lower stripe and glitch fragments. Closed lash joins original eye corners. Replace old high open lashes with matching pink skin.
- eye_right: keep turquoise framing, red fragments and orbital ribbons. Closed lash follows original lower diagonal eyelid arc.
- eye_bottom: keep pointed pink surrounding silhouette and all ribbons. Closed lash follows original lower curve, remove open upper contour.
- hero_face: change ONLY SMALL purple eye on VIEWER LEFT. Keep large turquoise-framed open eye, mouth, expression, every hair strand and every slash unchanged. Preserve overlapping hair.

생성 결과가 캔버스를 정확히 유지하지 않아 실제 출력은 별도 정합과 합성으로 보정했습니다. 실제 프로그램은 수정된 PNG 프레임을 로드하며 외부 이미지 생성 서비스에 연결하지 않습니다.

## 정합 검수
원본 주변 특징점 기준 RMS: eye_left0.57px, eye_right0.69px, eye_bottom0.64px, hero_face 작은눈주변0.90px. 이 수치는 특징점 좌표 잔차이며 생성한 눈꺼풀의 미술적 동일성을 보증하는 값은 아닙니다. 교체 영역 밖 픽셀 변경은0입니다. 소녀 화면 오른쪽 큰눈은 수정하지 않았습니다.
