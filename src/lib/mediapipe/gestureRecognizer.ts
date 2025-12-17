import { GestureRecognizer, FilesetResolver } from '@mediapipe/tasks-vision';

let gestureRecognizer: GestureRecognizer | undefined = undefined;

export const createGestureRecognizer = async () => {
  const vision = await FilesetResolver.forVisionTasks(
    'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@latest/wasm'
  );

  gestureRecognizer = await GestureRecognizer.createFromOptions(vision, {
    baseOptions: {
      modelAssetPath: 'https://storage.googleapis.com/mediapipe-models/gesture_recognizer/gesture_recognizer/float16/1/gesture_recognizer.task',
      delegate: 'GPU',
    },
    runningMode: 'VIDEO',
    numHands: 2, // Detect up to 2 hands
  });

  return gestureRecognizer;
};

export const getGestureRecognizer = () => {
  if (!gestureRecognizer) {
    throw new Error('Gesture recognizer not initialized');
  }
  return gestureRecognizer;
};
