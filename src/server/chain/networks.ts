import { env } from '../env';

type EvmNetwork = {
  name: string;
  explorer: string;
  rpcUrl: string;
  uniswapV3Factory: string;
};

const UNISWAP_V3_FACTORY = '0x1F98431c8aD98523631AE4a59f267346ea31F984';

export const EVM_NETWORKS = {
  eth: {
    name: 'Ethereum',
    explorer: 'https://etherscan.io',
    rpcUrl: env.RPC_URL_ETH ?? 'https://ethereum-rpc.publicnode.com',
    uniswapV3Factory: UNISWAP_V3_FACTORY,
  },
  arbitrum: {
    name: 'Arbitrum',
    explorer: 'https://arbiscan.io',
    rpcUrl: env.RPC_URL_ARBITRUM ?? 'https://arbitrum-one-rpc.publicnode.com',
    uniswapV3Factory: UNISWAP_V3_FACTORY,
  },
  optimism: {
    name: 'OP Mainnet',
    explorer: 'https://optimistic.etherscan.io',
    rpcUrl: env.RPC_URL_OPTIMISM ?? 'https://optimism-rpc.publicnode.com',
    uniswapV3Factory: UNISWAP_V3_FACTORY,
  },
  polygon_pos: {
    name: 'Polygon',
    explorer: 'https://polygonscan.com',
    rpcUrl: env.RPC_URL_POLYGON_POS ?? 'https://polygon-bor-rpc.publicnode.com',
    uniswapV3Factory: UNISWAP_V3_FACTORY,
  },
  base: {
    name: 'Base',
    explorer: 'https://basescan.org',
    rpcUrl: env.RPC_URL_BASE ?? 'https://base-rpc.publicnode.com',
    uniswapV3Factory: '0x33128a8fC17869897dcE68Ed026d694621f6FDfD',
  },
  bsc: {
    name: 'BNB Chain',
    explorer: 'https://bscscan.com',
    rpcUrl: env.RPC_URL_BSC ?? 'https://bsc-rpc.publicnode.com',
    uniswapV3Factory: '0xdB1d10011AD0Ff90774D0C6Bb92e5C5c8b4461F7',
  },
  avax: {
    name: 'Avalanche',
    explorer: 'https://snowtrace.io',
    rpcUrl: env.RPC_URL_AVAX ?? 'https://avalanche-c-chain-rpc.publicnode.com',
    uniswapV3Factory: '0x740b1c1de25031C31FF4fC9A62f554A55cdC1baD',
  },
} as const satisfies Record<string, EvmNetwork>;

export type EvmNetworkId = keyof typeof EVM_NETWORKS;

export const isEvmNetwork = (network: string): network is EvmNetworkId =>
  Object.hasOwn(EVM_NETWORKS, network);

export const EVM_ADDRESS = /^0x[\da-f]{40}$/i;
