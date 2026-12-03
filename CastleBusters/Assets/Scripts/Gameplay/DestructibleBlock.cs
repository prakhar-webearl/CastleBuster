using System.Collections;
using UnityEngine;

namespace CastleBusters
{
    public enum BlockKind
    {
        Stone,
        Timber,
        CrownTarget,
        ExplosiveBarrel
    }

    [RequireComponent(typeof(Rigidbody))]
    public class DestructibleBlock : MonoBehaviour
    {
        [SerializeField] private BlockKind kind = BlockKind.Stone;
        [SerializeField] private float health = 16f;
        [SerializeField] private int pointValue = 50;

        private bool _destroyed;
        private Renderer _renderer;
        private Vector3 _baseScale;
        private float _bobPhase;

        private void Start()
        {
            _renderer = GetComponent<Renderer>();
            _baseScale = transform.localScale;
            _bobPhase = Random.Range(0f, 6.28f);

            if (kind == BlockKind.CrownTarget)
                GameLoop.Instance?.RegisterTarget();
        }

        private void Update()
        {
            if (_destroyed) return;

            if (kind == BlockKind.CrownTarget)
            {
                _bobPhase += Time.deltaTime * 2.5f;
                transform.Rotate(0f, 45f * Time.deltaTime, 0f, Space.World);
                if (transform.position.y < -1.5f)
                {
                    BreakBlock();
                }
            }
            else if (transform.position.y < -3f)
            {
                BreakBlock();
            }
        }

        private void OnCollisionEnter(Collision collision)
        {
            if (_destroyed) return;
            float impact = collision.relativeVelocity.magnitude;
            if (impact < 2.2f) return;

            float dmg = impact * (collision.rigidbody != null ? Mathf.Max(1f, collision.rigidbody.mass * 0.45f) : 0.8f);
            health -= dmg;

            if (health <= 0f)
            {
                BreakBlock();
            }
            else if (impact > 5f)
            {
                StartCoroutine(FlashScaleRoutine());
            }
        }

        public void BreakBlock()
        {
            if (_destroyed) return;
            _destroyed = true;

            Vector3 pos = transform.position;
            bool isCrown = kind == BlockKind.CrownTarget;

            SpawnDebrisBurst(pos, isCrown);

            if (kind == BlockKind.ExplosiveBarrel)
            {
                SynthAudio.Instance?.PlayCannonFire(pos);
                CameraRigController.Instance?.AddShake(0.45f);
                var cols = Physics.OverlapSphere(pos, 4.2f);
                foreach (var c in cols)
                {
                    if (c.attachedRigidbody != null && c.gameObject != gameObject)
                        c.attachedRigidbody.AddExplosionForce(950f, pos, 4.2f, 1.2f);
                    var other = c.GetComponent<DestructibleBlock>();
                    if (other != null && other != this && Vector3.Distance(pos, c.transform.position) < 2.6f)
                        other.BreakBlock();
                }
            }
            else if (isCrown)
            {
                SynthAudio.Instance?.PlayCrownBreak(pos);
                CameraRigController.Instance?.AddShake(0.38f);
            }
            else
            {
                SynthAudio.Instance?.PlayBlockHit(pos, 0.8f);
            }

            if (isCrown)
                GameLoop.Instance?.OnTargetDestroyed(pos, pointValue);
            else
                GameLoop.Instance?.OnBlockDamaged(pos, pointValue);

            Destroy(gameObject);
        }

        private IEnumerator FlashScaleRoutine()
        {
            transform.localScale = _baseScale * 1.12f;
            yield return new WaitForSeconds(0.07f);
            if (!_destroyed)
                transform.localScale = _baseScale;
        }

        private void SpawnDebrisBurst(Vector3 pos, bool isCrown)
        {
            var go = new GameObject("DebrisBurst");
            go.transform.position = pos;
            var ps = go.AddComponent<ParticleSystem>();
            ps.Stop(true, ParticleSystemStopBehavior.StopEmittingAndClear);
            var main = ps.main;
            main.playOnAwake = false;
            main.duration = 0.4f;
            main.loop = false;
            main.startLifetime = new ParticleSystem.MinMaxCurve(0.35f, 0.7f);
            main.startSpeed = new ParticleSystem.MinMaxCurve(2.5f, 7f);
            main.startSize = new ParticleSystem.MinMaxCurve(0.15f, 0.35f);
            main.gravityModifier = 1.2f;

            Color c1 = kind switch
            {
                BlockKind.CrownTarget => Palette.Accent,
                BlockKind.Timber => Palette.Timber,
                BlockKind.ExplosiveBarrel => Palette.Danger,
                _ => Palette.Stone
            };
            Color c2 = isCrown ? Palette.UiText : Palette.Shadow;
            main.startColor = new ParticleSystem.MinMaxGradient(c1, c2);
            main.maxParticles = isCrown ? 36 : 16;

            var emission = ps.emission;
            emission.rateOverTime = 0f;
            emission.SetBursts(new[] { new ParticleSystem.Burst(0f, isCrown ? (short)28 : (short)12) });

            var shape = ps.shape;
            shape.shapeType = ParticleSystemShapeType.Sphere;
            shape.radius = 0.35f;

            ps.Play();
            Destroy(go, 1.2f);
        }
    }
}
