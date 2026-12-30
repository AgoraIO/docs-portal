export const boards = {
  korvo: {
    title: 'ESP32-S3-Korvo V2',
    product: '乐鑫 Espressif',
    stack: '开发板',
    description: '烧录固件后，通过 Bot Station 配对语音智能体。',
    example:
      'https://github.com/espressif/esp-webrtc-solution/tree/main/solutions/agora_demo',
    tags: ['ESP-IDF', 'WHIP', 'Opus'],
  },
  stick: {
    title: 'M5StickS3',
    product: 'M5Stack',
    stack: '开发板',
    description: '搭配 Python 后端，在掌上设备上体验半双工语音问答。',
    example: 'https://github.com/Ocean-lhy/RTE2026-StickS3-Demo',
    tags: ['ESP32-S3', 'RTSA Lite', 'FastAPI'],
  },
  stackchan: {
    title: 'StackChan',
    product: 'M5Stack',
    stack: '桌面机器人',
    description: '轻触机器人发起对话，或从浏览器呼叫机器人。示例为开发预览版。',
    example: 'https://github.com/SyunWong/agora-esp32-stackchan',
    tags: ['AI 玩具', 'Stack Chan'],
  },
};
