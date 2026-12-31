# Privacy Policy

**Release Web Smoke Test** Azure DevOps extension, published by OneLuckiDev

Effective date: December 31, 2026

## Summary
The publisher does not collect, receive, store, sell or share any data through this extension. The extension has no telemetry or analytics, and its tasks do not send information to any server operated by the publisher unless you enter such a server as a URL to test.

## Data the task processes
The task runs on the build or release agent used by your pipeline. It reads the values you configure: the URL(s) to test, expected return code, retry count and delay, SSL verification setting and maximum response header size. It uses these values only to perform the smoke test.

## Network connections
- The task sends HTTP or HTTPS GET requests to the URLs you configure and may follow redirects returned by those servers.
- Requests are sent through a proxy if one is configured in the agent's environment.
- As with any web request, the destination servers (and any proxy) receive information such as the agent's IP address and any credentials included in the URL. Their handling of that information is governed by their own policies.
- Response content is not saved or sent elsewhere; the task uses the response status to determine the result.

## Pipeline logs
The task writes the tested URLs, status codes and error details to your pipeline logs. Debug logs may include more detail, such as request settings. **This can include credentials or tokens that are part of a URL**, so avoid putting sensitive values in URLs. Access to and retention of pipeline logs are controlled by you and your Azure DevOps organization.

Turning off the **strictSSL** option disables certificate verification, which can expose request data to interception.

## Third-party services
Azure DevOps and the Visual Studio Marketplace are provided by Microsoft and are subject to the [Microsoft Privacy Statement](https://privacy.microsoft.com/privacystatement). The publisher may see aggregate extension statistics, reviews and questions that the Marketplace makes available to publishers. Information you post in GitHub issues is public and subject to GitHub's privacy statement.

## Changes to this policy
Updates will be published in this document with a new effective date.

## Contact
For privacy questions, [open an issue](https://github.com/jeffpriz/vsts-release-web-test/issues). Do not include sensitive information in an issue.
