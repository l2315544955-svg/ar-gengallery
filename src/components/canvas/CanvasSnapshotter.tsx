'use client'

import { useThree } from '@react-three/fiber'
import { forwardRef, useImperativeHandle } from 'react'

// 定义 ref 暴露的方法的类型
export interface SnapshotterRef {
  takeSnapshot: () => string;
}

// 使用 forwardRef 将父组件的 ref 传递给此组件
const CanvasSnapshotter = forwardRef<SnapshotterRef>((props, ref) => {
  const { gl } = useThree(); // 从 R3F 获取 WebGL renderer 实例

  // 通过 ref 向父组件暴露 takeSnapshot 函数
  useImperativeHandle(ref, () => ({
    takeSnapshot: () => {
      // toDataURL 需要在创建 Canvas 时设置 preserveDrawingBuffer: true
      return gl.domElement.toDataURL('image/png');
    }
  }));

  // 此组件不渲染任何可见内容
  return null;
});

CanvasSnapshotter.displayName = 'CanvasSnapshotter';

export default CanvasSnapshotter;


