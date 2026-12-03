import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import * as grpc from '@grpc/grpc-js';
import { connect, signers, Contract, GrpcClient } from '@hyperledger/fabric-gateway';

export interface OrgConfig {
  mspId: string;
  certPath: string;
  keyDir: string;
  tlsCertPath: string;
  peerEndpoint: string;
  peerHostAlias: string;
}

const channelName = 'mychannel';
const chaincodeName = 'certivert';

const cryptoPath = path.resolve(
  '/home/chris/Blockchain-Project/fabric-samples/test-network/organizations'
);

// ====================
// ORG CONFIGS
// ====================
export const org1: OrgConfig = {
  mspId: 'Org1MSP',
  certPath: path.join(
    cryptoPath,
    'peerOrganizations/org1.example.com/users/Admin@org1.example.com/msp/signcerts/cert.pem'
  ),
  keyDir: path.join(
    cryptoPath,
    'peerOrganizations/org1.example.com/users/Admin@org1.example.com/msp/keystore'
  ),
  tlsCertPath: path.join(
    cryptoPath,
    'peerOrganizations/org1.example.com/peers/peer0.org1.example.com/tls/ca.crt'
  ),
  peerEndpoint: 'localhost:7051',
  peerHostAlias: 'peer0.org1.example.com',
};

export const org2: OrgConfig = {
  mspId: 'Org2MSP',
  certPath: path.join(
    cryptoPath,
    'peerOrganizations/org2.example.com/users/Admin@org2.example.com/msp/signcerts/cert.pem'
  ),
  keyDir: path.join(
    cryptoPath,
    'peerOrganizations/org2.example.com/users/Admin@org2.example.com/msp/keystore'
  ),
  tlsCertPath: path.join(
    cryptoPath,
    'peerOrganizations/org2.example.com/peers/peer0.org2.example.com/tls/ca.crt'
  ),
  peerEndpoint: 'localhost:9051',
  peerHostAlias: 'peer0.org2.example.com',
};

// ====================
// HELPERS
// ====================
function assertFileExists(filePath: string, label: string) {
  if (!fs.existsSync(filePath)) throw new Error(`Missing ${label}: ${filePath}`);
}

function newGrpcClient(org: OrgConfig): GrpcClient {
  assertFileExists(org.tlsCertPath, 'TLS CA cert');
  const tlsRootCert = fs.readFileSync(org.tlsCertPath);
  const credentials = grpc.credentials.createSsl(tlsRootCert);

  return new grpc.Client(org.peerEndpoint, credentials, {
    'grpc.ssl_target_name_override': org.peerHostAlias,
    'grpc.default_authority': org.peerHostAlias,
  }) as unknown as GrpcClient;
}

function newIdentity(org: OrgConfig) {
  assertFileExists(org.certPath, 'signing cert');
  const credentials = fs.readFileSync(org.certPath);
  return { mspId: org.mspId, credentials, type: 'X.509' };
}

function newSigner(org: OrgConfig) {
  if (!fs.existsSync(org.keyDir)) throw new Error(`Missing keystore dir: ${org.keyDir}`);

  const files = fs.readdirSync(org.keyDir);
  const keyFile =
    files.find((f) => f.endsWith('_sk')) ||
    files.find((f) => f.endsWith('.pem')) ||
    files[0];
  if (!keyFile) throw new Error(`No private key found in keystore: ${org.keyDir}`);

  const privateKeyPem = fs.readFileSync(path.join(org.keyDir, keyFile));
  return signers.newPrivateKeySigner(crypto.createPrivateKey(privateKeyPem));
}

export async function getContract(org: OrgConfig): Promise<Contract> {
  const client = newGrpcClient(org);
  const identity = newIdentity(org);
  const signer = newSigner(org);

  const gateway = connect({ client, identity, signer });
  const network = gateway.getNetwork(channelName);
  return network.getContract(chaincodeName);
}

// ====================
// ORG SELECTION
// ====================
export function getOrgConfigForUser(mspId: string): OrgConfig {
  switch (mspId) {
    case 'Org1MSP':
      return org1;
    case 'Org2MSP':
      return org2;
    default:
      throw new Error(`Unsupported MSP ID: ${mspId}`);
  }
}

export async function getContractForUser(mspId: string): Promise<Contract> {
  const org = getOrgConfigForUser(mspId);
  return getContract(org);
}

// ====================
// BLOCKCHAIN FUNCTION
// ====================
/**
 * Store certificate minimal info (ID + hash) on blockchain
 */
export async function storeCertificateOnBlockchain(params: {
  mspId?: string;
  hash: string;
}) {
  const orgMspId = params.mspId || 'Org1MSP'; // default to Org1
  const contract = await getContractForUser(orgMspId);

  // Submit transaction
  await contract.submitTransaction('IssueCertificateMinimal', orgMspId, params.hash);

  return { success: true };
}