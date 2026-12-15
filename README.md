# Orangebeard pipeline summary (Azure DevOps task)

Shows the Orangebeard test runs of a pipeline on the run summary tab and in one pull request thread that is updated on
every run. The task never fails the pipeline because of reporting.

```yaml
variables:
  ORANGEBEARD_RUN_INFO_FILE: $(Agent.TempDirectory)/orangebeard-run-info.jsonl

steps:
  - script: ./run-the-tests.sh      # reports to Orangebeard with a current client
  - task: OrangebeardPipelineSummary@0
    condition: always()
    inputs:
      token: $(ORANGEBEARD_TOKEN)
    env:
      SYSTEM_ACCESSTOKEN: $(System.AccessToken)   # for the pull request comment
```

The build service identity needs the "Contribute to pull requests" permission on the repository for the comment.

## Development

```
node --test task/*.test.js
```

Package with `tfx extension create --manifest-globs vss-extension.json`.
