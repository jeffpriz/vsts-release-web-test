const fs = require('fs');
const os = require('os');
const path = require('path');

const temporaryDirectory = fs.mkdtempSync(path.join(os.tmpdir(), 'web-smoke-test-'));
const taskDirectory = path.join(temporaryDirectory, 'ReleaseWebTest');
const originalAgentTempDirectory = process.env.AGENT_TEMPDIRECTORY;
fs.cpSync(path.resolve(__dirname, '../../_package/ReleaseWebTest/v2'), taskDirectory, { recursive: true });
process.env.TASK_TEST_DIR = taskDirectory;
process.env.AGENT_TEMPDIRECTORY = temporaryDirectory;

exports.mochaHooks = {
    afterAll() {
        fs.rmSync(temporaryDirectory, { recursive: true, force: true });
        delete process.env.TASK_TEST_DIR;
        if (originalAgentTempDirectory === undefined) delete process.env.AGENT_TEMPDIRECTORY;
        else process.env.AGENT_TEMPDIRECTORY = originalAgentTempDirectory;
    }
};
