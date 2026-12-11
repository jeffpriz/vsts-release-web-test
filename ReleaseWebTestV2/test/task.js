const assert = require('assert');
const http = require('http');
const path = require('path');
const { execFile } = require('child_process');
const fs = require('fs');
const { execFileSync } = require('child_process');
const taskDirectory = process.env.TASK_TEST_DIR;
const task = require(require('path').join(taskDirectory, 'task.json'));

describe('task execution', function () {
    it('does not execute the task when its module is imported', function () {
        const env = { ...process.env };
        for (const name of Object.keys(env)) {
            if (name.startsWith('INPUT_')) delete env[name];
        }
        const modulePath = require('path').join(__dirname, '..', '.build', 'webtest.js');
        const output = execFileSync(process.execPath, ['-e', 'require(process.argv[1])', modulePath], {
            env,
            encoding: 'utf8'
        });
        assert.doesNotMatch(output, /Running web site validation tests|##vso\[task\.(issue|complete)/);
    });

    it('stages only the task files and bundled notices', function () {
        assert.deepStrictEqual(fs.readdirSync(taskDirectory).sort(), [
            'LICENSE', 'THIRD-PARTY-NOTICES.txt', 'dist', 'icon.png', 'task.json'
        ]);
        assert.deepStrictEqual(fs.readdirSync(require('path').join(taskDirectory, 'dist')).sort(), [
            'webtest.js', 'webtest.js.LEGAL.txt'
        ]);
    });

    it('declares version 2 with Node 24 and the Node 20 fallback', function () {
        assert.strictEqual(Number(task.version.Major), 2);
        assert.strictEqual(task.minimumAgentVersion, '4.248.0');
        assert.strictEqual(task.execution.Node24.target, './dist/webtest.js');
        assert.strictEqual(task.execution.Node20_1.target, task.execution.Node24.target);
    });

    it('declares Node 24 and the Node 20 fallback for the same entry point', function () {
        assert.strictEqual(task.minimumAgentVersion, '4.248.0');
        assert.strictEqual(task.execution.Node24.target, './dist/webtest.js');
        assert.strictEqual(task.execution.Node20_1.target, task.execution.Node24.target);
    });

    it('checks URLs, retries failures, and reports unsuccessful checks', async function () {
        this.timeout(15000);
        let attempts = 0;
        const server = http.createServer((req, res) => {
            if (req.url === '/retry' && ++attempts > 1) {
                res.writeHead(200);
            } else {
                res.writeHead(req.url === '/ok' ? 200 : 503);
            }
            res.end();
        });
        await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
        const baseUrl = `http://127.0.0.1:${server.address().port}`;
        const run = (url, retries) => new Promise((resolve, reject) => {
            execFile(process.execPath, [path.join(taskDirectory, task.execution.Node24.target)], {
                env: {
                    ...process.env,
                    INPUT_URL: url,
                    INPUT_EXPECTEDRETURNCODE: '200',
                    INPUT_RETRYATTEMPTCOUNT: String(retries),
                    INPUT_RETRYDELAY: '1',
                    INPUT_STRICTSSL: 'true'
                }
            }, (error, stdout) => error ? reject(error) : resolve(stdout));
        });
        try {
            const success = await run(`${baseUrl}/ok,${baseUrl}/retry`, 1);
            assert.match(success, /Success!/);
            assert.doesNotMatch(success, /task\.complete result=Failed/);
            assert.strictEqual(attempts, 2);
            const failure = await run(`${baseUrl}/fail`, 0);
            assert.match(failure, /task\.complete result=Failed/);
        } finally {
            await new Promise(resolve => server.close(resolve));
        }
    });
});
