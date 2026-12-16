"""Criptomonedas disponibles: (símbolo, nombre, id en CoinGecko).

Es una lista fija porque CoinGecko tiene miles, con símbolos repetidos. Para sumar una,
agregarla acá con el id que figura en su página de CoinGecko ("API ID").
"""

CRYPTOS: list[tuple[str, str | None, str | None]] = [
    ("BTC", "Bitcoin", "bitcoin"),
    ("ETH", "Ethereum", "ethereum"),
    ("USDT", "Tether", "tether"),
    ("USDC", "USD Coin", "usd-coin"),
    ("DAI", "Dai", "dai"),
    ("SOL", "Solana", "solana"),
    ("BNB", "BNB", "binancecoin"),
    ("XRP", "XRP", "ripple"),
    ("ADA", "Cardano", "cardano"),
    ("DOGE", "Dogecoin", "dogecoin"),
    ("DOT", "Polkadot", "polkadot"),
    ("LTC", "Litecoin", "litecoin"),
    ("LINK", "Chainlink", "chainlink"),
    ("AVAX", "Avalanche", "avalanche-2"),
    ("TRX", "TRON", "tron"),
    ("POL", "Polygon", "polygon-ecosystem-token"),
    ("SHIB", "Shiba Inu", "shiba-inu"),
    ("XLM", "Stellar", "stellar"),
    ("BCH", "Bitcoin Cash", "bitcoin-cash"),
    ("UNI", "Uniswap", "uniswap"),
]
