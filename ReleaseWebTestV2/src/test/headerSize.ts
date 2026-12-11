import * as assert from 'assert';
import * as http from 'http';
import * as path from 'path';
import { execFile } from 'child_process';
import { AddressInfo } from 'net';
import { after, before, describe, it } from 'mocha';

describe('response header size', function() {
    let server:http.Server;
    let url:string;
    let requests:number;

    before(function(done) {
        server = http.createServer((req, res) => {
            requests++;
            if(req.url === '/redirect') {
                res.writeHead(302, { Location: '/large' });
            }
            else {
                if(req.url === '/large') {
                    res.setHeader('Content-Security-Policy', 'a'.repeat(20000));
                }
                res.writeHead(200);
            }
            res.end();
        });
        server.listen(0, '127.0.0.1', () => {
            url = 'http://127.0.0.1:' + (server.address() as AddressInfo).port;
            done();
        });
    });

    after(function(done) {
        server.close(done);
    });

    function runTask(route:string, maxHeaderSize?:string):Promise<string> {
        const env = Object.assign({}, process.env, {
            INPUT_URL: url + route,
            INPUT_EXPECTEDRETURNCODE: '200',
            INPUT_RETRYATTEMPTCOUNT: '0',
            INPUT_RETRYDELAY: '0',
            INPUT_STRICTSSL: 'true',
            INPUT_MAXHEADERSIZE: maxHeaderSize || ''
        });
        return new Promise((resolve, reject) => {
            execFile(process.execPath, [path.join(process.env.TASK_TEST_DIR!, 'dist', 'webtest.js')], { env: env }, (error, stdout, stderr) => {
                if(error) {
                    reject(error);
                }
                else {
                    resolve(stdout + stderr);
                }
            });
        });
    }

    it('uses the default limit when no value is supplied', async function() {
        const output = await runTask('/');
        assert.match(output, /Status Code is:200/);
        assert.doesNotMatch(output, /task\.complete result=Failed/);
    });

    it('accepts large response headers when the limit is increased', async function() {
        const output = await runTask('/large', '32768');
        assert.match(output, /Status Code is:200/);
        assert.doesNotMatch(output, /task\.complete result=Failed/);
    });

    it('enforces the configured limit on response headers', async function() {
        const output = await runTask('/large', '8192');
        assert.match(output, /UND_ERR_HEADERS_OVERFLOW/);
        assert.match(output, /task\.complete result=Failed/);
    });

    it('applies the limit after redirects', async function() {
        const output = await runTask('/redirect', '32768');
        assert.match(output, /Status Code is:200/);
        assert.doesNotMatch(output, /task\.complete result=Failed/);
        const limitedOutput = await runTask('/redirect', '8192');
        assert.match(limitedOutput, /UND_ERR_HEADERS_OVERFLOW/);
        assert.match(limitedOutput, /task\.complete result=Failed/);
    });

    it('rejects invalid limits before making a request', async function() {
        for(const value of ['0', '-1', '1.5', '12abc', '2147483648']) {
            requests = 0;
            const output = await runTask('/', value);
            assert.match(output, /Maximum response header size must be a positive integer/);
            assert.match(output, /task\.complete result=Failed/);
            assert.strictEqual(requests, 0);
        }
    });
});
