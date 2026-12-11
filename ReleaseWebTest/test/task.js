const assert = require('assert');
const http = require('http');
const path = require('path');
const { execFile } = require('child_process');
const task = require('../task.json');
const taskV2 = require('../../ReleaseWebTestV2/task.json');
const extension = require('../../vss-extension.json');

describe('task execution', function () {
    it('registers both independent major versions of the same task', function () {
        assert.strictEqual(task.id, taskV2.id);
        assert.strictEqual(task.name, 'oneluckidevWebSmokeTest');
        assert.strictEqual(taskV2.name, task.name);
        assert.strictEqual(Number(task.version.Major), 1);
        assert.strictEqual(Number(taskV2.version.Major), 2);
        assert.deepStrictEqual(taskV2.inputs, task.inputs);
        assert(extension.files.some(file => file.path === 'ReleaseWebTest' &&
            file.packagePath === 'ReleaseWebTest/v1'));
        assert(extension.files.some(file => file.path === '_package/ReleaseWebTest/v2' &&
            file.packagePath === 'ReleaseWebTest/v2'));
        const contributions = extension.contributions.filter(contribution =>
            contribution.type === 'ms.vss-distributed-task.task' &&
            contribution.properties.name === 'ReleaseWebTest');
        assert.strictEqual(contributions.length, 1);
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
            execFile(process.execPath, [path.join(__dirname, '..', task.execution.Node24.target)], {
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
