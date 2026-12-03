using UnityEngine;

namespace CastleBusters
{
    [RequireComponent(typeof(Rigidbody))]
    public class Cannonball : MonoBehaviour
    {
        private Rigidbody _rb;
        private float _age;
        private float _lowSpeedTimer;
        private bool _settled;

        private void Awake()
        {
            _rb = GetComponent<Rigidbody>();
        }

        private void Update()
        {
            if (_settled) return;
            _age += Time.deltaTime;

            if (transform.position.y < -6f || _age > 6.0f)
            {
                Settle();
                return;
            }

            if (_age > 0.6f && _rb.linearVelocity.sqrMagnitude < 0.35f)
            {
                _lowSpeedTimer += Time.deltaTime;
                if (_lowSpeedTimer >= 0.45f)
                    Settle();
            }
            else
            {
                _lowSpeedTimer = 0f;
            }
        }

        private void OnCollisionEnter(Collision collision)
        {
            if (collision.relativeVelocity.magnitude > 4f)
            {
                SynthAudio.Instance?.PlayBlockHit(transform.position, Mathf.Clamp01(collision.relativeVelocity.magnitude / 18f));
                CameraRigController.Instance?.AddShake(0.18f);
            }
        }

        private void Settle()
        {
            if (_settled) return;
            _settled = true;
            GameLoop.Instance?.NotifyProjectileSettled();
            Destroy(gameObject, 2.5f);
        }
    }
}
