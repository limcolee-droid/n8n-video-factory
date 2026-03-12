const express = require('express');
const cors = require('cors');
const { exec } = require('child_process');
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = 3005;

app.use(cors());
app.use(express.static('public'));

// 완성된 영상을 Serve할 수 있도록 설정
app.use('/output', express.static(path.join(__dirname)));

app.get('/api/music-list', (req, res) => {
    try {
        const files = fs.readdirSync(__dirname).filter(f => f.endsWith('.mp3'));
        res.json({ success: true, files: files });
    } catch (e) {
        res.json({ success: false, error: e.message });
    }
});

const https = require('https');

app.post('/api/generate', express.json(), async (req, res) => {
    const { musicFile, customLyrics, autoImages } = req.body;

    console.log(`[UI Request] Starting video generation with ${musicFile || 'default'}...`);

    // Get audio duration to spread lyrics evenly
    let audioDuration = 180; // Default 3 minutes
    let audioPath = path.resolve(__dirname, musicFile || 'audio.mp3');
    if (!fs.existsSync(audioPath)) {
        const fallbackList = fs.readdirSync(__dirname).filter(f => f.endsWith('.mp3'));
        if (fallbackList.length > 0) audioPath = path.resolve(__dirname, fallbackList[0]);
    }

    // Attempt to get exact duration
    if (fs.existsSync(audioPath)) {
        try {
            const ffInfo = await new Promise((res) => exec(`"${require('@ffmpeg-installer/ffmpeg').path}" -i "${audioPath}" 2>&1`, (e, out) => res(out)));
            const match = ffInfo.match(/Duration: (\d+):(\d+):(\d+\.\d+)/);
            if (match) {
                audioDuration = parseFloat(match[1]) * 3600 + parseFloat(match[2]) * 60 + parseFloat(match[3]);
            }
        } catch (e) { }
    }

    const manualSrtPath = path.join(__dirname, 'manual_lyrics.srt');
    if (customLyrics && customLyrics.trim().length > 0) {
        let finalSrtContent = customLyrics;

        if (!customLyrics.includes('-->')) {
            // [Chorus], {Verse} 같은 괄호 태그 및 특수 기호를 줄 단위로 싹 지우기
            const lines = customLyrics
                .split('\n')
                .map(l => l.replace(/\[.*?\]|\{.*?\}|\(.*?\)/g, '').trim())
                .filter(l => l.length > 0);

            finalSrtContent = '';

            let currentSeconds = Math.min(10, audioDuration * 0.1);
            let timePerLine = Math.max(2, (audioDuration - currentSeconds) / (lines.length > 0 ? lines.length : 1));

            lines.forEach((line, index) => {
                const sH = Math.floor(currentSeconds / 3600).toString().padStart(2, '0');
                const sM = Math.floor((currentSeconds % 3600) / 60).toString().padStart(2, '0');
                const sS_whole = Math.floor(currentSeconds % 60).toString().padStart(2, '0');
                const sS_ms = ((currentSeconds % 1).toFixed(3)).substring(2, 5).padEnd(3, '0');

                // 가사는 다음 가사가 나오기 전까지 유지하거나 최대 8초간 띄워둡니다.
                const duration = Math.min(timePerLine * 0.9, 8);
                const endSecTotal = currentSeconds + duration;

                const eH = Math.floor(endSecTotal / 3600).toString().padStart(2, '0');
                const eM = Math.floor((endSecTotal % 3600) / 60).toString().padStart(2, '0');
                const eS_whole = Math.floor(endSecTotal % 60).toString().padStart(2, '0');
                const eS_ms = ((endSecTotal % 1).toFixed(3)).substring(2, 5).padEnd(3, '0');

                finalSrtContent += `${index + 1}\n${sH}:${sM}:${sS_whole},${sS_ms} --> ${eH}:${eM}:${eS_whole},${eS_ms}\n${line}\n\n`;

                // 다음 가사 위치 이동
                currentSeconds += timePerLine;
            });
            console.log(`[UI Request] 일반 텍스트 감지! ${timePerLine.toFixed(1)}초 간격으로 가사를 자동 맵핑했습니다.`);
        }

        fs.writeFileSync(manualSrtPath, finalSrtContent, 'utf8');
        console.log(`[UI Request] 유저가 수동 가사를 등록했습니다. (Whisper AI 패스!)`);
    } else {
        if (fs.existsSync(manualSrtPath)) fs.unlinkSync(manualSrtPath);
    }

    const inputDir = path.resolve(__dirname, 'images');

    // ===============================================
    // 🔥 AI 자동 그림 생성 로직 (Pollinations API)
    // ===============================================
    // ===============================================
    // 🔥 AI 자동 그림 생성 로직 (Pollinations API)
    // ===============================================
    if (autoImages) {
        console.log(`[Auto Image AI] 🎨 AI 그림을 자동으로 그리고 있습니다...`);

        // 기존 이미지들 싹 청소하기
        if (fs.existsSync(inputDir)) {
            fs.readdirSync(inputDir).forEach(f => {
                const p = path.join(inputDir, f);
                try { fs.unlinkSync(p); } catch (e) { }
            });
        } else {
            fs.mkdirSync(inputDir);
        }

        let lines = [];
        if (customLyrics && customLyrics.trim().length > 0) {
            // 가사에서 의미 있는 줄(키워드)들만 30개 뽑기 (--> 및 태그 없는 순수 텍스트 줄 필터링)
            lines = customLyrics.replace(/\[.*?\]|\{.*?\}/g, '').split('\n').map(l => l.trim()).filter(l => l.length > 2 && !l.includes('-->') && isNaN(l));
        }

        if (lines.length === 0) {
            lines = ["A beautiful cinematic scenery with musical vibes", "Emotional cinematic shot", "Epic masterpiece background", "Dramatic lighting concept art", "Stunning visual aesthetic"];
        }

        // 너무 많은 요청은 멈춤(Hang)을 유발하므로 30장 -> 최대 8장으로 기획 변경
        let maxImages = 8;
        if (lines.length === 0) {
            lines = ["Cinematic abstract aesthetic visual"];
        }
        while (lines.length < maxImages) {
            lines = lines.concat(lines);
        }

        // 8장 순차 다운로드 (타임아웃 적용)
        const keywords = lines.slice(0, maxImages).map(l => encodeURIComponent(l.substring(0, 60) + ' cinematic masterpiece HD trending on artstation'));

        for (let i = 0; i < keywords.length; i++) {
            const seed = Math.floor(Math.random() * 1000000);
            const url = `https://image.pollinations.ai/prompt/${keywords[i]}?width=1920&height=1080&nologo=true&seed=${seed}`;
            const dest = path.join(inputDir, `ai-gen-${i}.jpg`);

            let success = false;
            for (let retry = 0; retry < 2; retry++) {
                try {
                    const controller = new AbortController();
                    const timeoutId = setTimeout(() => { controller.abort(); }, 25000); // 넉넉히 25초 타임아웃 부여

                    const response = await fetch(url, { signal: controller.signal });
                    clearTimeout(timeoutId);

                    if (!response.ok) {
                        throw new Error(`HTTP ${response.status}`);
                    }

                    const arrayBuffer = await response.arrayBuffer();
                    fs.writeFileSync(dest, Buffer.from(arrayBuffer));
                    console.log(`[Auto Image AI] ✅ ${i + 1}번째 AI 그림 생성 완료!`);
                    success = true;
                    // API 과부하 방지를 위해 1.5초 휴식
                    await new Promise(r => setTimeout(r, 1500));
                    break;
                } catch (e) {
                    const msg = e.name || e.message;
                    console.log(`[Auto Image AI] ❌ ${i + 1}번째 그림 시도 ${retry + 1}/2 실패:`, msg);
                    await new Promise(r => setTimeout(r, 2000)); // 에러 발생시 조금 더 긴 대기
                }
            }
            if (!success) {
                console.log(`[Auto Image AI] ⏭️ ${i + 1}번째 그림은 실패하여 건너뜁니다.`);
            }
        }
    }
    // 만약 넘어온 파일이 없다면 첫번째 mp3를 기본으로 사용
    if (!fs.existsSync(audioPath)) {
        const fallbackList = fs.readdirSync(__dirname).filter(f => f.endsWith('.mp3'));
        if (fallbackList.length > 0) {
            audioPath = path.resolve(__dirname, fallbackList[0]);
        }
    }

    const uniqueId = Date.now();
    const outputFilename = `ready-video-${uniqueId}.mp4`;
    const outputPath = path.resolve(__dirname, outputFilename);

    const command = `node generate_slides.js "${inputDir}" "${audioPath}" "${outputPath}"`;

    // 비동기로 실행하여 브라우저 대기 시간을 줄이거나, 기다렸다가 결과를 리턴
    exec(command, (error, stdout, stderr) => {
        if (error) {
            console.error(`exec error: ${error}`);
            return res.json({ success: false, error: error.message, logs: stderr });
        }
        console.log(`[Success] Video generated: ${outputFilename}`);
        res.json({ success: true, videoUrl: `/output/${outputFilename}`, logs: stdout });
    });
});

app.listen(PORT, () => {
    console.log(`===============================================`);
    console.log(` 🚀 TradingNow Video Studio Sub-Server is RUNNING!`);
    console.log(` 💻 Please open your browser and go to:`);
    console.log(`    http://localhost:${PORT}`);
    console.log(`===============================================`);
});
