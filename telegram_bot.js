const TelegramBot = require('node-telegram-bot-api');
const { execSync } = require('child_process');
const path = require('path');
const fs = require('fs');

const token = '8704292668:AAGaskd4mi3zIx6cRb9PEHpTP1Ak8PNfJmw';

try {
    const bot = new TelegramBot(token, { polling: true });

    // MP3 파일 목록을 가져오는 함수
    const getMusicFiles = () => {
        const dir = __dirname;
        return fs.readdirSync(dir).filter(f => f.endsWith('.mp3'));
    };

    bot.onText(/\/start/, (msg) => {
        const chatId = msg.chat.id;
        bot.sendMessage(chatId, "🎉 환영합니다!\n\n/list ➡️ 현재 준비된 음악 목록 보기\n/makevideo [번호] ➡️ 원하는 음악 번호로 영상 제작하기\n/makevideo ➡️ 랜덤 음악으로 자동 제작!");
    });

    bot.onText(/\/list/, (msg) => {
        const chatId = msg.chat.id;
        const musicFiles = getMusicFiles();

        if (musicFiles.length === 0) {
            bot.sendMessage(chatId, "폴더에 사용할 수 있는 MP3 음악 파일이 없습니다.");
            return;
        }

        let response = "🎵 [사용 가능한 음악 목록입니다]\n\n";
        musicFiles.forEach((file, index) => {
            // 파일명에서 확장자를 빼고 깔끔하게 표시
            const displayName = file.replace('.mp3', '');
            response += `${index + 1}. ${displayName}\n`;
        });

        response += "\n💡 사용법: 예를 들어 3번 음악으로 만들고 싶다면\n👉 `/makevideo 3` 이라고 입력하세요!";
        bot.sendMessage(chatId, response);
    });

    bot.onText(/\/makevideo\s*(\d*)/, (msg, match) => {
        const chatId = msg.chat.id;
        const inputNum = parseInt(match[1]);

        let musicFiles = getMusicFiles();

        if (musicFiles.length === 0) {
            bot.sendMessage(chatId, "⚠️ 폴더에 저장된 음악(mp3) 파일이 없어서 진행할 수 없습니다.");
            return;
        }

        let selectedMusic;

        // 숫자가 올바르게 입력된 경우
        if (!isNaN(inputNum) && inputNum > 0 && inputNum <= musicFiles.length) {
            selectedMusic = musicFiles[inputNum - 1];
        }
        // 숫자를 입력했지만 범위를 벗어난 경우
        else if (match[1]) {
            bot.sendMessage(chatId, `⚠️ ${inputNum}번 음악이 존재하지 않아 제일 첫 번째 음악으로 대체합니다.`);
            selectedMusic = musicFiles[0];
        }
        // 번호를 안누른 경우 랜덤으로 배정!
        else {
            selectedMusic = musicFiles[Math.floor(Math.random() * musicFiles.length)];
            bot.sendMessage(chatId, `🎲 번호를 입력하지 않으셔서 랜덤 음악으로 제작을 시작합니다!`);
        }

        const displayName = selectedMusic.replace('.mp3', '');
        bot.sendMessage(chatId, `🎬 Video Generation Started!\n🎵 BGM: [ ${displayName} ]\n영상을 굽는 중입니다. 잠시만 기다려주세요...`);

        try {
            const inputDir = path.resolve(__dirname, 'images');
            let audioPath = path.resolve(__dirname, selectedMusic);

            // 다중 요청이 겹칠 수 있으므로 현재 시간을 넣은 고유 출력 파일명 생성
            const uniqueId = Date.now();
            const outputPath = path.resolve(__dirname, `output-telegram-${uniqueId}.mp4`);

            console.log(`Trigger received. Generating video with ${selectedMusic}...`);
            // 엔진 스크립트 가동!
            execSync(`node generate_slides.js "${inputDir}" "${audioPath}" "${outputPath}"`);

            bot.sendMessage(chatId, "✅ 영상 렌더링 완료! 업로드 중...");

            // 영상 전송
            bot.sendVideo(chatId, outputPath, {
                caption: `🚀 TradingNow 자동 생성 숏츠!\n\n🎵 배경음악: ${displayName}`
            }).then(() => {
                // 전송이 끝나면 하드 용량 확보를 위해 임시 렌더링 동영상 삭제
                if (fs.existsSync(outputPath)) {
                    fs.unlinkSync(outputPath);
                }
            });

        } catch (error) {
            console.error(error);
            bot.sendMessage(chatId, "❌ 에러 발생: " + error.message);
        }
    });

    console.log("Telegram Bot Server with Dynamic Music is running!");
} catch (e) {
    console.log("Initialization error:", e);
}
