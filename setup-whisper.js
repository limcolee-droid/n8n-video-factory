const fs = require('fs');
const https = require('https');
const path = require('path');
const { execSync } = require('child_process');

const dir = path.join(__dirname, 'whisper');
if (!fs.existsSync(dir)) fs.mkdirSync(dir);

const downloads = [
    {
        url: 'https://github.com/ggerganov/whisper.cpp/releases/download/v1.7.1/whisper-bin-x64.zip',
        dest: path.join(dir, 'whisper.zip')
    },
    {
        url: 'https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-base.bin',
        dest: path.join(dir, 'ggml-base.bin')
    }
];

function downloadFile(url, dest) {
    return new Promise((resolve, reject) => {
        if (fs.existsSync(dest)) {
            console.log(`[Skip] Already exists: ${dest}`);
            return resolve();
        }
        console.log(`[Download] Starting: ${url} -> ${dest}`);

        const file = fs.createWriteStream(dest);
        https.get(url, response => {
            if (response.statusCode === 301 || response.statusCode === 302) {
                return downloadFile(response.headers.location, dest).then(resolve).catch(reject);
            }
            if (response.statusCode !== 200) {
                return reject(new Error(`Failed to get '${url}' (${response.statusCode})`));
            }
            const total = parseInt(response.headers['content-length'], 10);
            let downloaded = 0;
            response.on('data', chunk => {
                downloaded += chunk.length;
                if (total) {
                    process.stdout.write(`\rProgress: ${Math.round((downloaded / total) * 100)}%`);
                }
            });
            response.pipe(file);
            file.on('finish', () => {
                file.close();
                console.log(`\n[Complete] ${dest}`);
                resolve();
            });
        }).on('error', err => {
            fs.unlink(dest, () => { });
            reject(err);
        });
    });
}

async function setup() {
    try {
        console.log("=========================================");
        console.log("   Whisper AI Local Setup Started");
        console.log("=========================================");

        for (const dl of downloads) {
            await downloadFile(dl.url, dl.dest);
        }

        // Unzip Whisper binary
        const zipFile = path.join(dir, 'whisper.zip');
        if (fs.existsSync(zipFile)) {
            console.log("Extracting whisper binary...");
            try {
                execSync(`powershell -command "Expand-Archive -Path '${zipFile}' -DestinationPath '${dir}' -Force"`);
                console.log("Extraction successful.");
            } catch (e) {
                console.log("Error extracting:", e.message);
            }
        }
        console.log("Setup Complete! AI Engine is ready.");

    } catch (e) {
        console.error("Setup failed:", e);
    }
}

setup();
