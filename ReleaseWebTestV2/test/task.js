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

    it('follows redirects without URL or punycode deprecation warnings', async function () {
        const seen = [];
        const server = http.createServer((req, res) => {
            seen.push(req.headers.authorization);
            if (req.url === '/redirect') res.writeHead(302, { Location: '/missing' });
            else res.writeHead(404);
            res.end();
        });
        await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
        try {
            const url = new URL(`http://127.0.0.1:${server.address().port}/redirect`);
            url.username = 'user';
            url.password = 'pass';
            const output = await new Promise((resolve, reject) => {
                execFile(process.execPath, ['--pending-deprecation', path.join(taskDirectory, task.execution.Node24.target)], {
                    env: {
                        ...process.env,
                        NODE_NO_WARNINGS: '0',
                        NO_PROXY: '*',
                        no_proxy: '*',
                        INPUT_URL: url.href,
                        INPUT_EXPECTEDRETURNCODE: '404',
                        INPUT_RETRYATTEMPTCOUNT: '0',
                        INPUT_RETRYDELAY: '0',
                        INPUT_STRICTSSL: 'true'
                    }
                }, (error, stdout, stderr) => error ? reject(error) : resolve(stdout + stderr));
            });
            assert.match(output, /Status Code is:404/);
            assert.doesNotMatch(output, /task\.complete result=Failed|DEP0169|DEP0040/);
            assert.deepStrictEqual(seen, ['Basic dXNlcjpwYXNz', 'Basic dXNlcjpwYXNz']);
        } finally {
            await new Promise(resolve => server.close(resolve));
        }
    });

    it('uses the configured HTTP proxy and enforces the header limit', async function () {
        let requests = 0;
        const proxy = http.createServer((req, res) => {
            requests++;
            assert.strictEqual(req.url, 'http://example.test/large');
            res.setHeader('X-Large', 'a'.repeat(20000));
            res.writeHead(200);
            res.end();
        });
        await new Promise(resolve => proxy.listen(0, '127.0.0.1', resolve));
        try {
            const run = maxHeaderSize => new Promise((resolve, reject) => {
                execFile(process.execPath, [path.join(taskDirectory, task.execution.Node24.target)], {
                    env: {
                        ...process.env,
                        http_proxy: `http://127.0.0.1:${proxy.address().port}`,
                        no_proxy: '',
                        NO_PROXY: '',
                        INPUT_URL: 'http://example.test/large',
                        INPUT_EXPECTEDRETURNCODE: '200',
                        INPUT_RETRYATTEMPTCOUNT: '0',
                        INPUT_RETRYDELAY: '0',
                        INPUT_STRICTSSL: 'true',
                        INPUT_MAXHEADERSIZE: maxHeaderSize
                    }
                }, (error, stdout, stderr) => error ? reject(error) : resolve(stdout + stderr));
            });
            assert.match(await run('32768'), /Status Code is:200/);
            assert.match(await run('8192'), /UND_ERR_HEADERS_OVERFLOW/);
            assert.strictEqual(requests, 2);
        } finally {
            await new Promise(resolve => proxy.close(resolve));
        }
    });

    it('does not forward URL credentials to a different origin', async function () {
        let receivedAuthorization;
        const destination = http.createServer((req, res) => {
            receivedAuthorization = req.headers.authorization;
            res.end();
        });
        await new Promise(resolve => destination.listen(0, '127.0.0.1', resolve));
        const redirect = http.createServer((req, res) => {
            res.writeHead(302, { Location: `http://127.0.0.1:${destination.address().port}/` });
            res.end();
        });
        await new Promise(resolve => redirect.listen(0, '127.0.0.1', resolve));
        try {
            const url = new URL(`http://127.0.0.1:${redirect.address().port}/`);
            url.username = 'user';
            url.password = 'pass';
            const output = await new Promise((resolve, reject) => {
                execFile(process.execPath, [path.join(taskDirectory, task.execution.Node24.target)], {
                    env: {
                        ...process.env,
                        NO_PROXY: '*',
                        no_proxy: '*',
                        INPUT_URL: url.href,
                        INPUT_EXPECTEDRETURNCODE: '200',
                        INPUT_RETRYATTEMPTCOUNT: '0',
                        INPUT_RETRYDELAY: '0',
                        INPUT_STRICTSSL: 'true'
                    }
                }, (error, stdout) => error ? reject(error) : resolve(stdout));
            });
            assert.match(output, /Status Code is:200/);
            assert.strictEqual(receivedAuthorization, undefined);
        } finally {
            await new Promise(resolve => redirect.close(resolve));
            await new Promise(resolve => destination.close(resolve));
        }
    });
});
