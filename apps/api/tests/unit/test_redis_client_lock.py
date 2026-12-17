"""RedisClient.acquire_lock が、ロックの取得成功と失敗を正しく判定することを確認する。"""

from unittest.mock import MagicMock, patch

import pytest

from api.infrastructure.redis_client import RedisClient


@pytest.fixture
def redis_set():
    """upstash_redis.Redis の set をモックして返す。"""
    RedisClient.reset_for_testing()
    with patch("api.infrastructure.redis_client.Redis") as redis_cls:
        client = MagicMock()
        redis_cls.return_value = client
        yield client.set
    RedisClient.reset_for_testing()


class TestAcquireLock:
    def test_lock_id_is_returned_when_acquired(self, redis_set):
        redis_set.return_value = True

        lock_id = RedisClient().acquire_lock(key="lock", ex=600)

        assert isinstance(lock_id, str)
        redis_set.assert_called_once_with("lock", lock_id, nx=True, ex=600)

    # SDK は、取得できなかったとき False を返す。None の場合も失敗として扱う
    @pytest.mark.parametrize("not_acquired", [False, None])
    def test_none_is_returned_when_lock_is_held(self, redis_set, not_acquired):
        redis_set.return_value = not_acquired

        assert RedisClient().acquire_lock(key="lock", ex=600) is None