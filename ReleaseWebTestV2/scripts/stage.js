const fs = require('fs');
const path = require('path');

const taskDir = path.resolve(__dirname, '..');
const rootDir = path.resolve(taskDir, '..');
const stageDir = path.join(rootDir, '_package', 'ReleaseWebTest', 'v2');
const bundleDir = path.join(taskDir, '.build', 'bundle');
const metadata = JSON.parse(fs.readFileSync(path.join(taskDir, '.build', 'bundle-meta.json'), 'utf8'));

fs.rmSync(stageDir, { recursive: true, force: true });
fs.mkdirSync(path.join(stageDir, 'dist'), { recursive: true });
for (const name of ['task.json', 'icon.png']) {
    fs.copyFileSync(path.join(taskDir, name), path.join(stageDir, name));
}
for (const name of ['webtest.js', 'webtest.js.LEGAL.txt']) {
    fs.copyFileSync(path.join(bundleDir, name), path.join(stageDir, 'dist', name));
}
fs.copyFileSync(path.join(rootDir, 'LICENSE'), path.join(stageDir, 'LICENSE'));

const packages = new Set();
for (const input of Object.keys(metadata.inputs)) {
    let dir = path.dirname(path.resolve(taskDir, input));
    while (dir.includes(`${path.sep}node_modules${path.sep}`) && !fs.existsSync(path.join(dir, 'package.json'))) {
        dir = path.dirname(dir);
    }
    if (dir.includes(`${path.sep}node_modules${path.sep}`)) packages.add(dir);
}

const notices = [];
for (const dir of [...packages].sort()) {
    const pkg = JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8'));
    const files = fs.readdirSync(dir).filter(name => /^(license|licence|copying|notice|thirdpartynotice)(\.|$)/i.test(name));
    if (!files.length) {
        const readme = fs.readdirSync(dir).find(name => /^readme(\.|$)/i.test(name));
        if (!readme) throw new Error(`No license or README found for ${pkg.name}@${pkg.version}`);
        files.push(readme);
    }
    for (const file of files.sort()) {
        notices.push(`--- ${pkg.name}@${pkg.version}: ${file} ---\n\n${fs.readFileSync(path.join(dir, file), 'utf8')}`);
    }
}
fs.writeFileSync(path.join(stageDir, 'THIRD-PARTY-NOTICES.txt'), notices.join('\n\n'));
