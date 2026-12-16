import { execFileSync } from 'node:child_process';
import { readFileSync, unlinkSync } from 'node:fs';
import type { Browser, Page } from 'playwright';

const output = 'artifacts/group';
const canvas = { width: 2160, height: 1216 };
const roles = ['Ava · Host', 'Theo · Guest', 'Mina · Guest', 'Kitchen', 'Courier'];
export const phone = { width: 390, height: 844 };
const x = (index: number) => 44 + index * 420;
const y = 206;

function font(file: string) {
  return readFileSync('node_modules/@expo-google-fonts/' + file + '.ttf').toString('base64');
}

// capture the surrounding titles on a separate track, leaving the five app screens untouched.
export async function startReel(browser: Browser, pages: Page[]) {
  const titles = await browser.newPage({ viewport: canvas });
  await titles.setContent(`<style>
    @font-face {font-family:brand;src:url(data:font/ttf;base64,${font('fraunces/900Black_Italic/Fraunces_900Black_Italic')})}
    @font-face {font-family:sans;src:url(data:font/ttf;base64,${font('dm-sans/700Bold/DMSans_700Bold')})}
    body {margin:0 44px;background:#eee9de;color:#241e1a;font:28px sans}
    header {display:flex;align-items:center;gap:30px;height:120px;border-bottom:2px solid #d8d0bf}
    b {font:62px brand;color:#bb341b;letter-spacing:-3px}
    small {margin-left:auto;color:#6a675f;letter-spacing:1.8px;font-size:21px;text-transform:uppercase}
    section {position:absolute;top:${y}px;width:${phone.width}px;height:${phone.height}px;
      box-shadow:0 8px 24px #35271914;outline:2px solid #d8d0bf}
    span {position:absolute;top:-61px;left:0;display:flex;align-items:center;gap:14px}
    span:before {content:'';background:#aaa08b;width:14px;height:14px;border-radius:50%}
    .focus {outline:4px solid #bb341b}
    .focus span {color:#ac311a}
    .focus span:before {background:#bb341b}
    footer {position:absolute;bottom:56px;font-size:43px;letter-spacing:-1.2px}
  </style>
  <header><b>Supper</b>Group ordering<small>Five browser sessions</small></header>
  ${roles.map((role, i) => `<section style="left:${x(i)}px"><span>${role}</span></section>`).join('')}
  <footer></footer>`);
  await Promise.all(
    pages.map((page) =>
      page.screencast.showActions({ duration: 350, style: { title: 'display:none' } }),
    ),
  );
  const tracks = [titles, ...pages];
  const paths = tracks.map((_, i) => `${output}/track-${i}.webm`);
  await Promise.all(
    tracks.map((page) =>
      page.evaluate(async () => {
        await document.fonts.ready;
      }),
    ),
  );
  let started = false;
  return {
    async cue(text: string, active: Page[], ms = 1100) {
      await titles.evaluate(
        ({ text, indices }) => {
          document.querySelector('footer')!.textContent = text;
          document
            .querySelectorAll('section')
            .forEach((node, i) => node.classList.toggle('focus', indices.includes(i)));
        },
        { text, indices: active.map((page) => pages.indexOf(page)) },
      );
      if (!started) {
        await Promise.all(
          tracks.map((page, i) =>
            page.screencast.start({
              size: page.viewportSize()!,
              path: paths[i],
              quality: 95,
            }),
          ),
        );
        started = true;
      }
      await Bun.sleep(ms);
    },
    async finish() {
      await Promise.all(tracks.map((page) => page.screencast.stop()));
      const inputs = paths.flatMap((path) => ['-i', path]);
      const overlays = pages.map(
        (_, i) =>
          `[${i ? 'stage' + i : '0:v'}][${i + 1}:v]overlay=${x(i)}:${y}:shortest=1[stage${i + 1}]`,
      );
      execFileSync('ffmpeg', [
        '-v',
        'error',
        '-y',
        ...inputs,
        '-filter_complex',
        overlays.join(';'),
        '-map',
        '[stage5]',
        '-c:v',
        'libx264',
        '-preset',
        'veryfast',
        '-crf',
        '15',
        '-pix_fmt',
        'yuv420p',
        '-movflags',
        '+faststart',
        output + '/supper.mp4',
      ]);
      paths.forEach((path) => unlinkSync(path));
    },
  };
}
