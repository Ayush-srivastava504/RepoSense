"""The web tier's server-side calls must be able to skip the per-IP rate limit.

Without this, SSR/ISR/sitemap traffic shares one anonymous 50/min bucket (Vercel
egress IPs) and legitimate page renders get 429s. The bypass must be opt-in
(no key configured -> disabled) and compare in constant time.
"""
import pathlib

ROOT = pathlib.Path(__file__).resolve().parents[1] / 'src'
RATE = (ROOT / 'middleware' / 'rate_limit.py').read_text()
CONFIG = (ROOT / 'configs' / 'config.py').read_text()


def test_setting_exists_and_defaults_to_disabled():
    assert "INTERNAL_API_KEY: str = ''" in CONFIG


def test_bypass_is_wired_into_the_middleware():
    body = RATE.split('async def rate_limit_middleware')[1]
    assert '_internal_bypass(request)' in body


def test_bypass_needs_a_configured_key_and_uses_constant_time_compare():
    fn = RATE.split('def _internal_bypass')[1].split('def get_client_ip')[0]
    assert 'if not configured_key:' in fn and 'return False' in fn
    assert "request.headers.get('X-Internal-Key'" in fn
    assert 'hmac.compare_digest' in fn


# ---- private-network bypass: the web container's SSR calls, even with no INTERNAL_API_KEY ----
import sys

sys.path.insert(0, str(ROOT))


def _request(host, headers=None):
    from starlette.requests import Request
    raw = [(k.lower().encode(), v.encode()) for k, v in (headers or {}).items()]
    return Request({'type': 'http', 'method': 'GET', 'path': '/', 'headers': raw, 'client': (host, 1234) if host else None})


def test_private_network_call_without_forwarding_headers_is_internal():
    from middleware.rate_limit import _private_network_bypass
    assert _private_network_bypass(_request('172.18.0.5'))   # web container on the Docker network
    assert _private_network_bypass(_request('127.0.0.1'))    # host-local scripts


def test_anything_that_came_through_caddy_or_from_outside_is_still_limited():
    from middleware.rate_limit import _private_network_bypass
    # Caddy proxies every public request from a private address, but always adds X-Forwarded-For.
    assert not _private_network_bypass(_request('172.18.0.9', {'X-Forwarded-For': '203.0.113.7'}))
    assert not _private_network_bypass(_request('172.18.0.9', {'CF-Connecting-IP': '203.0.113.7'}))
    assert not _private_network_bypass(_request('8.8.8.8'))
    assert not _private_network_bypass(_request(None))
    assert not _private_network_bypass(_request('testclient'))


def test_private_network_bypass_is_wired_into_the_middleware():
    body = RATE.split('async def rate_limit_middleware')[1]
    assert '_private_network_bypass(request)' in body


# ---- client IP: only what our own proxy saw counts, so the limit can't be dodged with headers ----
def test_client_ip_ignores_cdn_headers_the_visitor_can_set():
    from middleware.rate_limit import get_client_ip
    r = _request('172.18.0.9', {'X-Forwarded-For': '8.8.8.8', 'CF-Connecting-IP': '1.2.3.4', 'True-Client-IP': '5.6.7.8'})
    assert get_client_ip(r) == '8.8.8.8'


def test_client_ip_uses_the_hop_caddy_appended_not_a_spoofed_leftmost_one():
    from middleware.rate_limit import get_client_ip
    assert get_client_ip(_request('172.18.0.9', {'X-Forwarded-For': '9.9.9.9, 8.8.8.8'})) == '8.8.8.8'
    assert get_client_ip(_request('172.18.0.5')) == '172.18.0.5'


def test_cf_connecting_ip_is_trusted_only_from_a_real_cloudflare_edge():
    from middleware.rate_limit import get_client_ip
    # proxied (orange cloud): Caddy saw a Cloudflare edge, so its CF-Connecting-IP is the visitor
    assert get_client_ip(_request('172.18.0.9', {'X-Forwarded-For': '162.158.10.20', 'CF-Connecting-IP': '8.8.8.8'})) == '8.8.8.8'
    assert get_client_ip(_request('172.18.0.9', {'X-Forwarded-For': '2606:4700::1', 'CF-Connecting-IP': '8.8.4.4'})) == '8.8.4.4'
    # spoofed: visitor connected directly and set the header themselves
    assert get_client_ip(_request('172.18.0.9', {'X-Forwarded-For': '8.8.8.8', 'CF-Connecting-IP': '1.2.3.4'})) == '8.8.8.8'
    # spoofed leftmost XFF entry claiming to be Cloudflare doesn't count either
    assert get_client_ip(_request('172.18.0.9', {'X-Forwarded-For': '162.158.10.20, 8.8.8.8', 'CF-Connecting-IP': '1.2.3.4'})) == '8.8.8.8'
