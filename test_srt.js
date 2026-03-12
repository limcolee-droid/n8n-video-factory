const customLyrics = `[Intro]
In the depths of my soul, a storm is brewing
A maelstrom of emotions, as the darkness is looming
The winds howl like a beast, as the thunder rumbles and rolls
A cacophony of chaos, that threatens to consume my soul

[Verse 1]
I'm lost in the wilderness, of this desolate land
Where the shadows roam free, and the light is but a distant hand
I'm searching for a beacon, to guide me through the night
But the only sound I hear, is the pounding of my heart's desperate fight

[Pre-Chorus]
And then I see it, a glimpse of hope on the horizon
A ray of light that pierces, the darkness that has been my prison
But it's fleeting, and it's gone, leaving me with nothing but the pain
Of a love that's lost, and a heart that's broken in vain

[Chorus]
Oh, the storm is raging, like a wildfire out of control
It's burning everything, leaving nothing but ashes and cold
I'm trying to find my way, through the ruins of my heart
But the storm is raging on, and it's tearing me apart

[Verse 2]
I'm trying to hold on, to the fragments of my mind
But the storm is relentless, and it's leaving me behind
I'm searching for a lifeline, to pull me from the abyss
But it's slipping through my fingers, like sand in the wilderness

[Pre-Chorus]
And then I see it, a glimpse of hope on the horizon
A ray of light that pierces, the darkness that has been my prison
But it's fleeting, and it's gone, leaving me with nothing but the pain
Of a love that's lost, and a heart that's broken in vain

[Chorus]
Oh, the storm is raging, like a wildfire out of control
It's burning everything, leaving nothing but ashes and cold
I'm trying to find my way, through the ruins of my heart
But the storm is raging on, and it's tearing me apart

[Bridge]
I'm lost in the eye of the storm, where the chaos reigns supreme
I'm dancing with the demons, in a waltz of madness and extremes
I'm screaming at the top of my lungs, but my voice is drowned out by the pain
I'm trapped in this whirlpool, with no escape from the shame

[Chorus]
Oh, the storm is raging, like a wildfire out of control
It's burning everything, leaving nothing but ashes and cold
I'm trying to find my way, through the ruins of my heart
But the storm is raging on, and it's tearing me apart

[Outro]
And when the storm subsides, and the sun begins to shine
I'll be left with nothing, but the memories of what's been mine
The scars will remain, the wounds will still be deep
But I'll rise from the ashes, like a phoenix from the sleep`;

let lines = customLyrics.split('\n')
    .map(l => l.replace(/\[.*?\]|\{.*?\}|\(.*?\)/g, '').trim())
    .filter(l => l.length > 0);

let finalSrtContent = '';

let timePerLine = 180 / (lines.length > 0 ? lines.length : 1);
if (timePerLine > 6) timePerLine = 6;

let currentSeconds = 8;

lines.forEach((line, index) => {
    const sH = Math.floor(currentSeconds / 3600).toString().padStart(2, '0');
    const sM = Math.floor((currentSeconds % 3600) / 60).toString().padStart(2, '0');
    const sS_whole = Math.floor(currentSeconds % 60).toString().padStart(2, '0');
    const sS_ms = ((currentSeconds % 1).toFixed(3)).substring(2, 5).padEnd(3, '0');

    // 가사가 너무 붙어있지 않게 한 템포(0.5초) 일찍 화면에서 내림
    const duration = Math.min(timePerLine, 4);
    const endSecTotal = currentSeconds + duration;

    const eH = Math.floor(endSecTotal / 3600).toString().padStart(2, '0');
    const eM = Math.floor((endSecTotal % 3600) / 60).toString().padStart(2, '0');
    const eS_whole = Math.floor(endSecTotal % 60).toString().padStart(2, '0');
    const eS_ms = ((endSecTotal % 1).toFixed(3)).substring(2, 5).padEnd(3, '0');

    finalSrtContent += `${index + 1}\n${sH}:${sM}:${sS_whole},${sS_ms} --> ${eH}:${eM}:${eS_whole},${eS_ms}\n${line}\n\n`;

    currentSeconds += timePerLine;
});

console.log(finalSrtContent.substring(0, 500));
