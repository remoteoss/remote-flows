import { JsonSchemaComparison } from '@remoteoss/remote-flows/internals';
import { RemoteFlows } from './RemoteFlows';
import {
  BASIC_INFO_VERSIONS,
  COUNTRY_CONTRACT_VERSIONS,
} from './schemaComparisonVersions';

export const JsonSchemaComparisonDemo = () => {
  return (
    <RemoteFlows proxy={{ url: window.location.origin }}>
      <JsonSchemaComparison
        basicInformationVersions={BASIC_INFO_VERSIONS}
        contractVersionsByCountry={COUNTRY_CONTRACT_VERSIONS}
      />
    </RemoteFlows>
  );
};
