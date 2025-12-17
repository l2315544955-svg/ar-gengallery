import { useState, useEffect, useRef } from 'react';
import { HandLandmarker, FilesetResolver, Landmark } from '@mediapipe/tasks-vision';

// Define gesture states
export type Gesture = 'IDLE' | 'PINCH' | 'OPEN';

// Define the data structure for a single hand
export interface HandResult {
  gesture: Gesture;
  landmarks: Landmark[] | null;
}

// Define the data structure for both hands
export interface HandData {
  left: HandResult;  // User's left hand
  right: HandResult; // User's right hand
}

// Thresholds for gesture detection
const PINCH_THRESHOLD = 0.04;
const OPEN_THRESHOLD = 0.15;

// Helper function to determine gesture from landmarks
function getGesture(landmarks: Landmark[]): Gesture {
  if (!landmarks || landmarks.length === 0) {
    return 'IDLE';
  }

  // 'PINCH' detection (thumb tip and index finger tip)
  const thumbTip = landmarks[4];
  const indexTip = landmarks[8];
  const pinchDistance = Math.sqrt(
    Math.pow(thumbTip.x - indexTip.x, 2) +
    Math.pow(thumbTip.y - indexTip.y, 2) +
    Math.pow(thumbTip.z - indexTip.z, 2)
  );

  if (pinchDistance < PINCH_THRESHOLD) {
    return 'PINCH';
  }

  // 'OPEN' detection (average distance from fingertips to wrist)
  const wrist = landmarks[0];
  const fingerTips = [landmarks[8], landmarks[12], landmarks[16], landmarks[20]];
  const avgDistance = fingerTips.reduce((sum, tip) => {
    return sum + Math.sqrt(
      Math.pow(tip.x - wrist.x, 2) +
      Math.pow(tip.y - wrist.y, 2)
    );
  }, 0) / fingerTips.length;

  if (avgDistance > OPEN_THRESHOLD) {
    return 'OPEN';
  }

  return 'IDLE';
}


export function useHandGesture() {
  const [hands, setHands] = useState<HandData>({
    left: { gesture: 'IDLE', landmarks: null },
    right: { gesture: 'IDLE', landmarks: null },
  });

  const handLandmarker = useRef<HandLandmarker | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const lastCheck = useRef(performance.now());
  const throttleInterval = 100; // 100ms throttle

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
          numHands: 2, // Detect two hands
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
  }, []);

  const detectHands = () => {
    if (videoRef.current && handLandmarker.current) {
      const now = performance.now();
      if (now - lastCheck.current > throttleInterval) {
        lastCheck.current = now;
        const results = handLandmarker.current.detectForVideo(videoRef.current, now);

        const newHandData: HandData = {
          left: { gesture: 'IDLE', landmarks: null },
          right: { gesture: 'IDLE', landmarks: null },
        };

        if (results.landmarks && results.landmarks.length > 0) {
          for (let i = 0; i < results.landmarks.length; i++) {
            const landmarks = results.landmarks[i];
            const handedness = results.handedness[i]?.[0]?.categoryName;
            const gesture = getGesture(landmarks);
            
            // MediaPipe's 'Left' is the user's right hand, and 'Right' is the user's left hand.
            if (handedness === 'Left') {
              newHandData.right = { gesture, landmarks };
            } else if (handedness === 'Right') {
              newHandData.left = { gesture, landmarks };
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
