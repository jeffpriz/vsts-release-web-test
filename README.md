# VSTS Web Release Smoke Test
TFS and VSTS release task to validate that a web app is available and running after in the release.  Written in node, not powershell, so may run on non-windows based build agents.


## Functionality
This task will do a http or https Get call on a url, or a list of urls and check that it receives an expected return code.
You may place multiple URLs in a comma separated string in the URL input, this allows you to easily set up a check on multiple individual servers in a server farm when applicable.
You may also Specify a number of retries, so that if a given call fails when first called the task will attempt to retry the call.  This allows for applications where the first call may time out or otherwise fail due to any sort of server "spin up" or other issues, but you don't want to fail the release for those situations.

## Task versions
Existing pipelines can continue using `oneluckidevWebSmokeTest@1`. To opt in to version 2, change the task reference to `oneluckidevWebSmokeTest@2`; the initial version 2 uses the same inputs and behavior as version 1. The two versions are maintained independently.

## Build and package

From `ReleaseWebTestV2`, run `npm ci` and `npm test`. The tests build and stage
the minified esbuild bundle, then execute a copy of the staged task outside the
repository so it cannot load the project's dependencies. The bundle targets
Node.js 24 and must also pass the Node.js 20 tests for the fallback handler.

Run `npm run build` and `npm run stage` to prepare `_package/ReleaseWebTest/v2`.
The extension package includes the original version 1 task and the staged
version 2 bundle, without source, tests, or `node_modules`. The version 2 stage
includes bundled third-party license notices.

## Input Value usage
**Url(s)**
 the url or list of URLs to call. The address information should include the protocol desired (http:// or https://).  This may be a list of addresses that are comma separated.
    
    Ex. "http://www.oneluckidev.com"
    
    Ex2. "http://server1/api/healthcheck, http://server2/api/healthcheck, http://server3/api/healthcheck"


**Expected Return Code**
      -- the response code returned by the server that you are expecting. 
    Ex. 200


**Number of Retry Attempts**
     -- the number of attempted retries that the task should go through before failing the task.  
    
    Ex. 3  --- three retries will give a total of four calls the first call, and then three retry attempts
    
    Ex2. 0  --- Zero retries to fail after the first call

**Delay Between Retries**
 -- The duration to wait between retry attempts.  This value is in milliseconds and defaults to 1000 (i.e. 1 second).

**strictSSL**
-- Checkbox to turn on or off stricSSL on the Request.  Turning this off will let the request ignore certificate issues (such as self-signed certificates).

**Maximum response header size (bytes)**
-- Optional positive integer limit for the total response header size in bytes (up to 2147483647). Leave blank to use the Node.js default. Increase it, for example to 65536, if large response headers cause a header overflow error. This applies to GET responses, including redirects; a HEAD request would still receive response headers.

## Smoke Test task goals

Simple task to test the availability of a web applicaiton or api after a deployment to verify that there is some expected response.  This allows for a sanity check at the end of the release in to an environment to verify that what was deployed is actually functional.  


## Requirements
Since the task is executed by the build agent, your build machines has to have access to the website you are trying to call.

## Release notes
**1.0.24:** The task prefers the Node.js 24 handler on agents version 4.265.1 or later. Agent version 4.248.0 or later is required; agents without Node.js 24 use the Node.js 20 handler as a temporary fallback. The Node.js 16 handler has been removed.

## Privacy
[Privacy Policy](https://github.com/jeffpriz/vsts-release-web-test/blob/master/PRIVACY.md)

## Images
![Smoke web test task preview](images/task.png)
![Smoke web test task preview detail](images/input.PNG)

## Source
[GitHub](https://github.com/jeffpriz/vsts-release-web-test)

## Issues
[File an issue](https://github.com/jeffpriz/vsts-release-web-test/issues)

## Credits
[Jeff Przylucki](http://www.oneluckidev.com)


Icon - Smoke Detector by Arthur Shlain from the Noun Project
