// Hook của Claude Code: ghi nguyên văn câu hỏi và câu trả lời vào docs/ai-log.md.
// UserPromptSubmit -> câu hỏi; Stop -> câu trả lời cuối cùng của lượt.
const fs = require('fs');
const path = require('path');

const logFile = process.env.AI_LOG_FILE || path.join(__dirname, '..', '..', 'docs', 'ai-log.md');

function format(input, now = new Date()) {
  if (input.hook_event_name === 'UserPromptSubmit') {
    const text = input.prompt || '';
    // Bỏ qua thông báo do hệ thống tự gửi, không phải câu người dùng gõ.
    if (!text.trim() || text.trimStart().startsWith('<task-notification>')) return '';
    return `\n---\n\n## Hỏi (${now.toLocaleString('vi-VN')})\n\n${text}\n`;
  }
  if (input.hook_event_name === 'Stop') {
    const text = input.last_assistant_message || '';
    return text.trim() ? `\n## Trả lời\n\n${text}\n` : '';
  }
  return '';
}

try {
  const entry = format(JSON.parse(fs.readFileSync(0, 'utf8')));
  if (entry) {
    fs.mkdirSync(path.dirname(logFile), { recursive: true });
    const old = fs.existsSync(logFile) ? fs.readFileSync(logFile, 'utf8') : '# Nhật ký trò chuyện với AI\n';
    // Không ghi lại nếu mục cuối file đã đúng là nội dung này.
    if (!old.endsWith(entry)) fs.writeFileSync(logFile, old + entry);
  }
} catch (err) {
  // Mã 1 chỉ hiện cảnh báo, không chặn cuộc trò chuyện.
  console.error(`ai-log: ${err.message}`);
  process.exitCode = 1;
}
