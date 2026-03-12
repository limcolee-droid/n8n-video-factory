const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');
const ffmpeg = require('fluent-ffmpeg');
const ffmpegInstaller = require('@ffmpeg-installer/ffmpeg');

ffmpeg.setFfmpegPath(ffmpegInstaller.path);
const args = process.argv.slice(2);
if (args.length < 3) process.exit(1);

const inputFolder = path.resolve(args[0]);
const audioFile = path.resolve(args[1]);
const outputFile = path.resolve(args[2]);

console.log(`[Slide Generator] Starting Build Workflow...`);

const files = fs.existsSync(inputFolder) ? fs.readdirSync(inputFolder).filter(f => f.match(/\.(jpg|jpeg|png)$/i)).sort() : [];
const command = ffmpeg();

// ==========================================
// 1. AI Whisper 자동 가사 추출 (100% 로컬 무료)
// ==========================================
const parsedAudio = path.parse(audioFile);
const tempSrtPath = path.join(__dirname, 'temp_subs.srt');
const tempWavPath = path.join(__dirname, 'temp_audio_16k.wav');
let useSubtitles = false;

// 사용할 AI 실행 파일의 경로 (번역 정확도를 위해 더 똑똑한 small 모델 우선 탐색)
const whisperExe = path.join(__dirname, 'whisper', 'main.exe');
let whisperModel = path.join(__dirname, 'whisper', 'ggml-small.bin');
if (!fs.existsSync(whisperModel)) {
    whisperModel = path.join(__dirname, 'whisper', 'ggml-base.bin');
}

const manualSrtPath = path.join(__dirname, 'manual_lyrics.srt');

if (fs.existsSync(manualSrtPath)) {
    console.log(`[Lyrics] 📝 사용자가 직접 입력한 가사를 감지했습니다! AI 번역을 건너뛰고 바로 반영합니다.`);
    fs.copyFileSync(manualSrtPath, tempSrtPath);
    useSubtitles = true;
} else if (fs.existsSync(whisperExe) && fs.existsSync(whisperModel)) {
    console.log(`[Whisper AI] 🤖 음악 듣고 한글 가사 자동 추출 중... (약 20~40초 소요, 잠시만 기다리세요)`);
    try {
        // Step 1: MP3를 16kHz WAV 파일로 변환 (Whisper.cpp가 스캔할 수 있도록)
        if (fs.existsSync(tempWavPath)) fs.unlinkSync(tempWavPath);
        execSync(`"${ffmpegInstaller.path}" -i "${audioFile}" -ar 16000 -ac 1 -c:a pcm_s16le "${tempWavPath}" -y`, { stdio: 'ignore' });

        // Step 2: Whisper.cpp 로컬 AI 돌리기 (-m 모델, -f 입력파일, -osrt 자막출력)
        // 이 명령어가 끝나면 파일명.srt (temp_audio_16k.wav.srt)가 폴더에 자동으로 생성됩니다.
        execSync(`"${whisperExe}" -m "${whisperModel}" -f "${tempWavPath}" -osrt`, { stdio: 'ignore' });

        const generatedSrt = tempWavPath + '.srt';
        if (fs.existsSync(generatedSrt)) {
            // 자막을 임시 공용 이름으로 바꿉니다
            fs.copyFileSync(generatedSrt, tempSrtPath);
            fs.unlinkSync(generatedSrt);
            useSubtitles = true;
            console.log(`[Whisper AI] ✨ 가사(SRT) 추출 완벽 성공! 영상에 덮어 씌웁니다.`);
        }
    } catch (err) {
        console.log(`[Whisper AI] ⚠️ 가사 추출 중 에러가 났습니다. 가사 없이 비디오를 만듭니다. error: ${err.message}`);
    }
} else {
    // 혹시라도 이전에 만들었던 수동 자막이 있으면 사용
    const manualSrt = path.join(path.dirname(audioFile), parsedAudio.name + '.srt');
    const defaultSrt = path.join(path.dirname(audioFile), 'lyrics.srt');
    if (fs.existsSync(manualSrt)) { fs.copyFileSync(manualSrt, tempSrtPath); useSubtitles = true; }
    else if (fs.existsSync(defaultSrt)) { fs.copyFileSync(defaultSrt, tempSrtPath); useSubtitles = true; }
}

let subFilter = '';
if (useSubtitles) {
    if (fs.existsSync(tempSrtPath)) {
        let srtContent = fs.readFileSync(tempSrtPath, 'utf8');
        // 가사 렌더링 시 [Intro], [Verse], (Chorus) 등 구조를 나타내는 괄호 제거
        srtContent = srtContent.replace(/\[.*?\]|\(.*?\)/g, '');
        fs.writeFileSync(tempSrtPath, srtContent, 'utf8');
    }

    // 윈도우 경로에서 콜론(:) 때문에 ffmpeg 필터가 깨지는 것을 방지
    const safeSrtPath = tempSrtPath.replace(/\\/g, '/').replace(/:/g, '\\:');
    subFilter = `,subtitles='${safeSrtPath}':force_style='FontSize=28,PrimaryColour=&H0000FFFF'`;
}

// ==========================================
// 2. 비디오 렌더링 로직 시작
// ==========================================
if (files.length === 0) {
    console.log(`[Auto-Visualize Mode] No images. Generating audio-reactive video...`);
    command.input(audioFile);

    let filterComplex = `[0:a]showfreqs=mode=bar:cmode=separate:size=1920x1080:colors=cyan|magenta|yellow[bg];[bg]format=yuv420p${subFilter}[outv]`;
    command.complexFilter(filterComplex, 'outv');
    command.outputOptions(['-map 0:a', '-c:v libx264', '-preset fast', '-c:a aac', '-b:a 192k', '-pix_fmt yuv420p']);
} else {
    console.log(`[Slideshow Infinite Loop Mode] Found ${files.length} images. Circling infinitely until song ends...`);
    const concatTextFile = path.join(__dirname, 'loop_slides.txt');
    let concatContent = '';
    const MAX_DURATION_SECONDS = 600;
    const totalLoops = Math.ceil(MAX_DURATION_SECONDS / (files.length * 5));

    for (let loop = 0; loop < totalLoops; loop++) {
        files.forEach(f => {
            const safePath = path.join(inputFolder, f).replace(/\\/g, '/').replace(/'/g, "'\\''");
            concatContent += `file '${safePath}'\nduration 5\n`;
        });
    }
    const lastSafePath = path.join(inputFolder, files[files.length - 1]).replace(/\\/g, '/').replace(/'/g, "'\\''");
    concatContent += `file '${lastSafePath}'\n`;
    fs.writeFileSync(concatTextFile, concatContent);

    command.input(concatTextFile).inputOptions(['-f concat', '-safe 0']);
    if (fs.existsSync(audioFile)) command.input(audioFile);

    const filterComplex = `[0:v]scale=1920:1080:force_original_aspect_ratio=increase,crop=1920:1080,setsar=1${subFilter}[outv]`;
    command.complexFilter(filterComplex, 'outv');

    command.outputOptions([
        '-c:v libx264',
        '-pix_fmt yuv420p',
        '-shortest'
    ]);

    if (fs.existsSync(audioFile)) {
        command.outputOptions(['-c:a aac', '-b:a 192k', '-map 1:a']);
    }
}

command.save(outputFile)
    .on('start', function (cmd) { console.log('FFmpeg spawn... (Running)\nCMD: ' + cmd); })
    .on('progress', function (p) { console.log('Processing video... ' + Math.round(p.percent || 0) + '% done'); })
    .on('end', function () {
        console.log(`\n[Success] Video created successfully at ${outputFile}`);
        // 렌더링 끝난 후 청소
        if (fs.existsSync(tempSrtPath)) fs.unlinkSync(tempSrtPath);
        if (fs.existsSync(tempWavPath)) fs.unlinkSync(tempWavPath);
    })
    .on('error', function (err) {
        console.error('\n[Error] ' + err.message);
        if (fs.existsSync(tempSrtPath)) fs.unlinkSync(tempSrtPath);
        if (fs.existsSync(tempWavPath)) fs.unlinkSync(tempWavPath);
        process.exit(1);
    });
