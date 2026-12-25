import { stdin, stdout } from 'node:process';

export function hiddenQuestion(prompt) {
  if (!stdin.isTTY) throw new Error('Run this command from an interactive terminal to enter the password securely.');
  stdout.write(prompt);
  return new Promise((resolve, reject) => {
    const wasRaw = stdin.isRaw;
    let value = '';
    const finish = () => {
      stdin.off('data', onData);
      stdin.setRawMode(wasRaw);
      stdout.write('\n');
    };
    const onData = (buffer) => {
      for (const character of buffer.toString('utf8')) {
        if (character === '\u0003') {
          finish();
          reject(new Error('Password entry cancelled.'));
          return;
        }
        if (character === '\r' || character === '\n') {
          finish();
          resolve(value);
          return;
        }
        if (character === '\u007f' || character === '\b') {
          if (value.length) {
            value = value.slice(0, -1);
            stdout.write('\b \b');
          }
        } else if (character >= ' ') {
          value += character;
          stdout.write('*');
        }
      }
    };
    stdin.setRawMode(true);
    stdin.resume();
    stdin.on('data', onData);
  });
}
