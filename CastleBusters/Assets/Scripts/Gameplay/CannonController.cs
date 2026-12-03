using UnityEngine;
using UnityEngine.InputSystem;
using UnityEngine.EventSystems;

namespace CastleBusters
{
    /// <summary>
    /// Controls the siege cannon aim, trajectory preview, recoil, and projectile firing.
    /// </summary>
    public class CannonController : MonoBehaviour
    {
        [Header("References")]
        [SerializeField] private Transform barrelPivot;
        [SerializeField] private Transform muzzlePoint;
        [SerializeField] private Material cannonballMaterial;
        [SerializeField] private Material dotMaterial;

        [Header("Aiming & Power")]
        [SerializeField] private float minPitch = 10f;
        [SerializeField] private float maxPitch = 58f;
        [SerializeField] private float maxYaw = 28f;
        [SerializeField] private float launchSpeed = 24f;
        [SerializeField] private float minSpeed = 16f;
        [SerializeField] private float maxSpeed = 32f;

        public float CurrentPitch { get; private set; } = 26f;
        public float CurrentYaw { get; private set; } = 0f;
        public float CurrentPowerNormalized => Mathf.InverseLerp(minSpeed, maxSpeed, launchSpeed);

        private Transform[] _dots;
        private Vector3 _barrelRestPos;
        private Vector3 _baseScale;
        private float _recoilOffset;
        private float _idlePhase;

        private void Start()
        {
            _baseScale = transform.localScale;
            if (barrelPivot != null)
                _barrelRestPos = barrelPivot.localPosition;

            CreateTrajectoryDots();
            ApplyAim();
        }

        private void CreateTrajectoryDots()
        {
            const int dotCount = 14;
            _dots = new Transform[dotCount];
            var container = new GameObject("TrajectoryDots").transform;
            container.SetParent(transform, false);
            for (int i = 0; i < dotCount; i++)
            {
                var dot = GameObject.CreatePrimitive(PrimitiveType.Sphere);
                dot.name = $"Dot_{i}";
                Destroy(dot.GetComponent<Collider>());
                dot.transform.SetParent(container, false);
                float s = Mathf.Lerp(0.22f, 0.08f, (float)i / (dotCount - 1));
                dot.transform.localScale = Vector3.one * s;
                var mr = dot.GetComponent<MeshRenderer>();
                if (dotMaterial != null) mr.sharedMaterial = dotMaterial;
                _dots[i] = dot.transform;
            }
        }

        private void Update()
        {
            var loop = GameLoop.Instance;
            if (loop == null) return;

            if (loop.State == RunState.Ready)
            {
                _idlePhase += Time.deltaTime;
                float bob = Mathf.Sin(_idlePhase * 2.2f) * 0.025f;
                transform.localScale = new Vector3(_baseScale.x, _baseScale.y * (1f + bob), _baseScale.z);
                SetDotsVisible(false);
                return;
            }

            transform.localScale = _baseScale;

            if (loop.State != RunState.Playing)
            {
                SetDotsVisible(false);
                return;
            }

            HandleAimInput();
            HandleFireInput();
            UpdateRecoil();
            UpdateTrajectoryDots();
        }

        private void HandleAimInput()
        {
            var kb = Keyboard.current;
            float dt = Time.deltaTime;
            if (kb != null)
            {
                if (kb.wKey.isPressed || kb.upArrowKey.isPressed) CurrentPitch += 32f * dt;
                if (kb.sKey.isPressed || kb.downArrowKey.isPressed) CurrentPitch -= 32f * dt;
                if (kb.aKey.isPressed || kb.leftArrowKey.isPressed) CurrentYaw -= 36f * dt;
                if (kb.dKey.isPressed || kb.rightArrowKey.isPressed) CurrentYaw += 36f * dt;
                if (kb.eKey.isPressed || kb.equalsKey.isPressed) launchSpeed += 12f * dt;
                if (kb.qKey.isPressed || kb.minusKey.isPressed) launchSpeed -= 12f * dt;
            }

            var mouse = Mouse.current;
            if (mouse != null && mouse.rightButton.isPressed)
            {
                Vector2 delta = mouse.delta.ReadValue();
                CurrentYaw += delta.x * 0.12f;
                CurrentPitch += delta.y * 0.12f;
            }
            if (mouse != null)
            {
                float scroll = mouse.scroll.ReadValue().y;
                if (Mathf.Abs(scroll) > 0.01f)
                    launchSpeed += Mathf.Sign(scroll) * 1.5f;
            }

            CurrentPitch = Mathf.Clamp(CurrentPitch, minPitch, maxPitch);
            CurrentYaw = Mathf.Clamp(CurrentYaw, -maxYaw, maxYaw);
            launchSpeed = Mathf.Clamp(launchSpeed, minSpeed, maxSpeed);
            ApplyAim();
        }

        private void HandleFireInput()
        {
            bool firePressed = false;
            var kb = Keyboard.current;
            if (kb != null && kb.spaceKey.wasPressedThisFrame)
                firePressed = true;

            var mouse = Mouse.current;
            if (mouse != null && mouse.leftButton.wasPressedThisFrame)
            {
                if (EventSystem.current == null || !EventSystem.current.IsPointerOverGameObject())
                    firePressed = true;
            }

            if (firePressed)
                Fire();
        }

        public bool Fire()
        {
            var loop = GameLoop.Instance;
            if (loop == null || !loop.CanFire() || muzzlePoint == null) return false;

            var ball = GameObject.CreatePrimitive(PrimitiveType.Sphere);
            ball.name = "Cannonball";
            ball.transform.position = muzzlePoint.position;
            ball.transform.localScale = Vector3.one * 0.65f;

            var mr = ball.GetComponent<MeshRenderer>();
            if (cannonballMaterial != null)
                mr.sharedMaterial = cannonballMaterial;

            var rb = ball.AddComponent<Rigidbody>();
            rb.mass = 4.5f;
            rb.collisionDetectionMode = CollisionDetectionMode.ContinuousDynamic;
            rb.linearVelocity = muzzlePoint.forward * launchSpeed;

            ball.AddComponent<Cannonball>();

            _recoilOffset = 0.45f;
            SpawnMuzzleBurst(muzzlePoint.position, muzzlePoint.forward);
            SynthAudio.Instance?.PlayCannonFire(muzzlePoint.position);
            CameraRigController.Instance?.AddShake(0.32f);
            loop.OnShotFired();
            return true;
        }

        private void ApplyAim()
        {
            transform.localRotation = Quaternion.Euler(0f, 90f + CurrentYaw, 0f);
            if (barrelPivot != null)
                barrelPivot.localRotation = Quaternion.Euler(-CurrentPitch, 0f, 0f);
        }

        private void UpdateRecoil()
        {
            if (barrelPivot == null) return;
            _recoilOffset = Mathf.Lerp(_recoilOffset, 0f, Time.deltaTime * 10f);
            barrelPivot.localPosition = _barrelRestPos + new Vector3(0f, 0f, -_recoilOffset);
        }

        private void SetDotsVisible(bool visible)
        {
            if (_dots == null) return;
            for (int i = 0; i < _dots.Length; i++)
            {
                if (_dots[i] != null && _dots[i].gameObject.activeSelf != visible)
                    _dots[i].gameObject.SetActive(visible);
            }
        }

        private void UpdateTrajectoryDots()
        {
            bool show = GameLoop.Instance != null && GameLoop.Instance.CanFire();
            SetDotsVisible(show);
            if (!show || muzzlePoint == null || _dots == null) return;

            Vector3 start = muzzlePoint.position;
            Vector3 vel = muzzlePoint.forward * launchSpeed;
            Vector3 g = Physics.gravity;

            for (int i = 0; i < _dots.Length; i++)
            {
                float t = (i + 1) * 0.08f;
                Vector3 pos = start + vel * t + 0.5f * g * (t * t);
                _dots[i].position = pos;
                _dots[i].gameObject.SetActive(pos.y > 0.05f);
            }
        }

        private void SpawnMuzzleBurst(Vector3 pos, Vector3 forward)
        {
            var go = new GameObject("MuzzleBurst");
            go.transform.position = pos;
            go.transform.rotation = Quaternion.LookRotation(forward);
            var ps = go.AddComponent<ParticleSystem>();
            ps.Stop(true, ParticleSystemStopBehavior.StopEmittingAndClear);
            var main = ps.main;
            main.playOnAwake = false;
            main.duration = 0.25f;
            main.loop = false;
            main.startLifetime = 0.35f;
            main.startSpeed = new ParticleSystem.MinMaxCurve(3f, 8f);
            main.startSize = new ParticleSystem.MinMaxCurve(0.25f, 0.5f);
            main.startColor = new ParticleSystem.MinMaxGradient(Palette.Accent, Palette.Stone);
            main.maxParticles = 18;
            var emission = ps.emission;
            emission.rateOverTime = 0f;
            emission.SetBursts(new[] { new ParticleSystem.Burst(0f, 14) });
            var shape = ps.shape;
            shape.shapeType = ParticleSystemShapeType.Cone;
            shape.angle = 22f;
            shape.radius = 0.15f;
            ps.Play();
            Destroy(go, 1.0f);
        }
    }
}
