import { useState, useEffect, useRef } from 'react';
import { HandLandmarker, FilesetResolver, Landmark } from '@mediapipe/tasks-vision';

// 定义手势状态
export type Gesture = 'IDLE' | 'PINCH' | 'OPEN' | 'FIST' | 'INDEX_POINT';

// 定义单手数据结构
export interface HandResult {
  gesture: Gesture;
  landmarks: Landmark[] | null;
  // 手掌中心位置（用于滑动检测）
  palmCenter: { x: number; y: number } | null;
  // 手掌方向向量（用于滑动检测）
  palmDirection: { x: number; y: number } | null;
  // 手肘方向角度（用于握拳旋转检测）
  elbowAngle: number | null;
  // 手掌滚转角（用食指根到小指根的向量估算，用于握拳转肘旋转）
  palmRollAngle: number | null;
}

// 定义双手数据结构
export interface HandData {
  left: HandResult;  // 用户左手
  right: HandResult; // 用户右手
}

// 手势检测阈值
const PINCH_THRESHOLD = 0.04;      // 捏合阈值
const OPEN_THRESHOLD = 0.15;       // 张开阈值
const FIST_THRESHOLD = 0.08;       // 握拳阈值
const INDEX_EXTEND_THRESHOLD = 0.12; // 食指伸出阈值

// 计算两点之间的距离
function distance3D(p1: Landmark, p2: Landmark): number {
  return Math.sqrt(
    Math.pow(p1.x - p2.x, 2) +
    Math.pow(p1.y - p2.y, 2) +
    Math.pow(p1.z - p2.z, 2)
  );
}

// 计算二维距离
function distance2D(p1: Landmark, p2: Landmark): number {
  return Math.sqrt(
    Math.pow(p1.x - p2.x, 2) +
    Math.pow(p1.y - p2.y, 2)
  );
}

// 判断手指是否伸直
function isFingerExtended(landmarks: Landmark[], fingerTipIdx: number, fingerMcpIdx: number): boolean {
  const tip = landmarks[fingerTipIdx];
  const mcp = landmarks[fingerMcpIdx]; // metacarpophalangeal joint (掌指关节)
  const wrist = landmarks[0];
  
  // 指尖到手腕的距离应该大于掌指关节到手腕的距离
  const tipToWrist = distance2D(tip, wrist);
  const mcpToWrist = distance2D(mcp, wrist);
  
  return tipToWrist > mcpToWrist * 1.2;
}

// 高级手势识别函数
function getGesture(landmarks: Landmark[]): Gesture {
  if (!landmarks || landmarks.length === 0) {
    return 'IDLE';
  }

  const thumbTip = landmarks[4];
  const indexTip = landmarks[8];
  const middleTip = landmarks[12];
  const ringTip = landmarks[16];
  const pinkyTip = landmarks[20];
  const wrist = landmarks[0];

  // 检测捏合手势（食指和拇指）
  const pinchDistance = distance3D(thumbTip, indexTip);
  if (pinchDistance < PINCH_THRESHOLD) {
    return 'PINCH';
  }

  // 检测食指单独伸出（其他手指收起）
  const indexExtended = isFingerExtended(landmarks, 8, 5);
  const middleExtended = isFingerExtended(landmarks, 12, 9);
  const ringExtended = isFingerExtended(landmarks, 16, 13);
  const pinkyExtended = isFingerExtended(landmarks, 20, 17);

  if (indexExtended && !middleExtended && !ringExtended && !pinkyExtended) {
    return 'INDEX_POINT';
  }

  // 检测握拳（所有手指到手腕的距离都很近）
  const fingerTips = [indexTip, middleTip, ringTip, pinkyTip];
  const avgDistanceToWrist = fingerTips.reduce((sum, tip) => {
    return sum + distance2D(tip, wrist);
  }, 0) / fingerTips.length;

  if (avgDistanceToWrist < FIST_THRESHOLD) {
    return 'FIST';
  }

  // 检测手掌张开（所有手指都伸展）
  if (indexExtended && middleExtended && ringExtended && pinkyExtended) {
    const avgDistance = fingerTips.reduce((sum, tip) => {
      return sum + distance2D(tip, wrist);
    }, 0) / fingerTips.length;

    if (avgDistance > OPEN_THRESHOLD) {
      return 'OPEN';
    }
  }

  return 'IDLE';
}

// 计算手掌中心、方向和手肘角度
function getPalmInfo(landmarks: Landmark[]): { 
  center: { x: number; y: number }, 
  direction: { x: number; y: number },
  elbowAngle: number,
  palmRollAngle: number
} {
  // 使用手腕和中指根部来计算手掌中心
  const wrist = landmarks[0];
  const middleMcp = landmarks[9];
  
  const center = {
    x: (wrist.x + middleMcp.x) / 2,
    y: (wrist.y + middleMcp.y) / 2
  };

  // 计算手掌方向向量（从手腕指向中指根部）
  const direction = {
    x: middleMcp.x - wrist.x,
    y: middleMcp.y - wrist.y
  };

  // 归一化方向向量
  const length = Math.sqrt(direction.x * direction.x + direction.y * direction.y);
  if (length > 0) {
    direction.x /= length;
    direction.y /= length;
  }

  // 计算手肘方向角度（基于手腕位置的水平角度）
  // 使用手腕到中指根部的向量来估算前臂方向
  const elbowAngle = Math.atan2(direction.y, direction.x);

  // 手掌滚转角（以食指根(5) -> 小指根(17)的向量作为掌面横向轴）
  const indexMcp = landmarks[5];
  const pinkyMcp = landmarks[17];
  const vx = pinkyMcp.x - indexMcp.x;
  const vy = pinkyMcp.y - indexMcp.y;
  const palmRollAngle = Math.atan2(vy, vx);

  return { center, direction, elbowAngle, palmRollAngle };
}


export function useHandGesture() {
  const [hands, setHands] = useState<HandData>({
    left: { gesture: 'IDLE', landmarks: null, palmCenter: null, palmDirection: null, elbowAngle: null, palmRollAngle: null },
    right: { gesture: 'IDLE', landmarks: null, palmCenter: null, palmDirection: null, elbowAngle: null, palmRollAngle: null },
  });

  const handLandmarker = useRef<HandLandmarker | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const lastCheck = useRef(performance.now());
  const throttleInterval = 100; // 100ms 节流

  useEffect(() => {
    async function setup() {
      try {
        const vision = await FilesetResolver.forVisionTasks(
          'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@latest/wasm'
        );
        const landmarker = await HandLandmarker.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath: `https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task`,
            delegate: 'GPU',
          },
          runningMode: 'VIDEO',
          numHands: 2, // 检测双手
        });
        handLandmarker.current = landmarker;
        startWebcam();
      } catch (e) {
        console.error('Failed to initialize HandLandmarker:', e);
      }
    }

    function startWebcam() {
      if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
        navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' } })
          .then((stream) => {
            const video = document.createElement('video');
            video.srcObject = stream;
            video.play();
            videoRef.current = video;
            video.onloadeddata = () => {
              requestAnimationFrame(detectHands);
            };
          })
          .catch(err => {
            console.error("Error accessing webcam:", err);
          });
      }
    }

    setup();

    return () => {
      // 清理资源
      if (videoRef.current?.srcObject) {
        const stream = videoRef.current.srcObject as MediaStream;
        stream.getTracks().forEach(track => track.stop());
      }
    };
  }, []);

  const detectHands = () => {
    if (videoRef.current && handLandmarker.current) {
      const now = performance.now();
      if (now - lastCheck.current > throttleInterval) {
        lastCheck.current = now;
        const results = handLandmarker.current.detectForVideo(videoRef.current, now);

        const newHandData: HandData = {
          left: { gesture: 'IDLE', landmarks: null, palmCenter: null, palmDirection: null, elbowAngle: null },
          right: { gesture: 'IDLE', landmarks: null, palmCenter: null, palmDirection: null, elbowAngle: null },
        };

        if (results.landmarks && results.landmarks.length > 0) {
          for (let i = 0; i < results.landmarks.length; i++) {
            const landmarks = results.landmarks[i];
            const handedness = results.handedness[i]?.[0]?.categoryName;
            const gesture = getGesture(landmarks);
            const palmInfo = getPalmInfo(landmarks);
            
            // MediaPipe的'Left'是用户的右手，'Right'是用户的左手
            if (handedness === 'Left') {
              newHandData.right = { 
                gesture, 
                landmarks,
                palmCenter: palmInfo.center,
                palmDirection: palmInfo.direction,
                elbowAngle: palmInfo.elbowAngle,
                palmRollAngle: palmInfo.palmRollAngle
              };
            } else if (handedness === 'Right') {
              newHandData.left = { 
                gesture, 
                landmarks,
                palmCenter: palmInfo.center,
                palmDirection: palmInfo.direction,
                elbowAngle: palmInfo.elbowAngle
              };
            }
          }
        }
        setHands(newHandData);
      }
    }
    requestAnimationFrame(detectHands);
  };

  return hands;
}
