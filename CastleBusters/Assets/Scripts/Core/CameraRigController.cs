using UnityEngine;

namespace CastleBusters
{
    /// <summary>
    /// Orthographic 2D side-view camera matching Castle Busters' dual-castle arena framing.
    /// </summary>
    public class CameraRigController : MonoBehaviour
    {
        public static CameraRigController Instance { get; private set; }

        [SerializeField] private Vector3 basePos = new Vector3(0f, 5.2f, -20f);
        [SerializeField] private float orthoSize = 7.4f;

        private Camera _cam;
        private float _shakeTrauma;

        private void Awake()
        {
            Instance = this;
            _cam = GetComponent<Camera>();
            if (_cam != null)
            {
                _cam.orthographic = true;
                _cam.orthographicSize = orthoSize;
            }
            transform.position = basePos;
            transform.rotation = Quaternion.identity;
        }

        public void AddShake(float amount)
        {
            _shakeTrauma = Mathf.Clamp01(_shakeTrauma + amount);
        }

        private void LateUpdate()
        {
            if (_cam != null && !_cam.orthographic)
            {
                _cam.orthographic = true;
                _cam.orthographicSize = orthoSize;
            }

            _shakeTrauma = Mathf.Max(0f, _shakeTrauma - Time.unscaledDeltaTime * 2.8f);
            float shake = _shakeTrauma * _shakeTrauma * 0.45f;
            Vector3 offset = new Vector3(
                (Mathf.PerlinNoise(Time.unscaledTime * 28f, 0f) - 0.5f) * 2f * shake,
                (Mathf.PerlinNoise(0f, Time.unscaledTime * 28f) - 0.5f) * 2f * shake,
                0f
            );

            transform.position = basePos + offset;
            transform.rotation = Quaternion.identity;
        }
    }
}
