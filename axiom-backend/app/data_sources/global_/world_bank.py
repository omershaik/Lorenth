from datetime import datetime
from typing import Any
from app.data_sources.base import BaseDataSource, DataPacket


class WorldBankSource(BaseDataSource):
    name = "world_bank"
    base_url = "https://api.worldbank.org/v2"
    rate_limit = 100

    # Map of common queries to indicator codes
    INDICATORS = {
        "gdp": "NY.GDP.MKTP.CD",
        "gdp_per_capita": "NY.GDP.PCAP.CD",
        "gdp_growth": "NY.GDP.MKTP.KD.ZG",
        "population": "SP.POP.TOTL",
        "inflation": "FP.CPI.TOTL.ZG",
        "unemployment": "SL.UEM.TOTL.ZS",
        "exports_pct_gdp": "NE.EXP.GNFS.ZS",
        "imports_pct_gdp": "NE.IMP.GNFS.ZS",
        "fdi_net": "BX.KLT.DINV.CD.WD",
        "gni_per_capita": "NY.GNP.PCAP.CD",
        "poverty_ratio": "SI.POV.NAHC",
        "life_expectancy": "SP.DYN.LE00.IN",
        "literacy_rate": "SE.ADT.LITR.ZS",
        "trade_openness": "NE.TRD.GNFS.ZS",
        "fdi_pct_gdp": "BX.KLT.DINV.CD.WD.GD.ZS",
        "military_expenditure": "MS.MIL.XPND.CD",
        "education_spending": "SE.XPD.TOTL.GD.ZS",
        "healthcare_spending": "SH.XPD.CHEX.GD.ZS",
        "co2_emissions": "EN.ATM.CO2E.KT",
        "forest_area": "AG.LND.FRST.ZS",
        "urban_population_pct": "SP.URB.TOTL.IN.ZS",
    }

    # Country name to ISO2 mapping (common ones)
    COUNTRIES = {
        "india": "IN",
        "us": "US",
        "usa": "US",
        "china": "CN",
        "uk": "GB",
        "united kingdom": "GB",
        "germany": "DE",
        "japan": "JP",
        "brazil": "BR",
        "france": "FR",
        "indonesia": "ID",
        "mexico": "MX",
        "nigeria": "NG",
        "south africa": "ZA",
        "uae": "AE",
        "united arab emirates": "AE",
        "saudi arabia": "SA",
        "singapore": "SG",
        "australia": "AU",
        "canada": "CA",
        "south korea": "KR",
        "russia": "RU",
        "italy": "IT",
        "spain": "ES",
    }

    @property
    def keywords(self):
        return [
            "gdp",
            "population",
            "inflation",
            "poverty",
            "unemployment",
            "exports",
            "imports",
            "fdi",
            "life expectancy",
            "literacy",
            "world bank",
            "global",
            "country comparison",
            "gni",
            "trade",
            "education",
            "healthcare",
            "forest",
            "emissions",
        ]

    async def fetch(self, params: dict) -> dict:
        indicator = params.get("indicator") or self.INDICATORS.get(
            params.get("dataset", "gdp"), "NY.GDP.MKTP.CD"
        )
        country = params.get("country", "IN")
        if len(country) > 2:
            country = self.COUNTRIES.get(country.lower(), country[:2].upper())
        years = params.get("years", 5)

        url = f"{self.base_url}/country/{country}/indicator/{indicator}"
        query = {"format": "json", "per_page": 50, "mrv": years}
        result = await self._http_get(url, params=query)
        return {"raw": result, "indicator": indicator, "country": country}

    def normalize(self, raw: Any, params: dict) -> DataPacket:
        data_points = []
        api_response = raw.get("raw", [])
        indicator = raw.get("indicator", "")
        country = raw.get("country", "")

        if isinstance(api_response, list) and len(api_response) > 1:
            for entry in api_response[1] or []:
                if entry.get("value") is not None:
                    data_points.append(
                        {
                            "year": int(entry["date"]) if entry.get("date") else None,
                            "value": float(entry["value"]),
                            "country": entry.get("country", {}).get("value", country),
                            "unit": entry.get("indicator", {}).get("value", ""),
                        }
                    )

        data_points.sort(key=lambda x: x.get("year", 0), reverse=True)

        return DataPacket(
            source="world_bank",
            dataset=params.get("dataset", "gdp"),
            indicator=indicator,
            data=data_points,
            citation=f"World Bank Open Data, {indicator}, accessed {datetime.now().strftime('%Y-%m-%d')}",
            fetched_at=datetime.now(),
        )
