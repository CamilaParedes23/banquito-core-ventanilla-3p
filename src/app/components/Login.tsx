import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { config } from '../config/env';
import {
  Box,
  Paper,
  Typography,
  TextField,
  Button,
  InputAdornment,
  IconButton,
  Alert,
  CircularProgress,
  Grid,
  Checkbox,
  Link,
  FormControlLabel,
} from '@mui/material';
import {
  Person,
  Lock,
  Visibility,
  VisibilityOff,
  Security,
  Login as LoginIcon,
  CalendarToday,
  CheckCircle,
  Shield,
} from '@mui/icons-material';
import bancoBackground from '@/assets/BANCO2.png';

export default function Login() {
  const { login } = useAuth();
  const [formData, setFormData] = useState({ usuario: '', password: '' });

  useEffect(() => {
    const remembered = localStorage.getItem('banquito_remembered_username');
    if (remembered) {
      setFormData((current) => ({ ...current, usuario: remembered }));
      setRememberMe(true);
    }
  }, []);
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      if (!formData.usuario || !formData.password) {
        throw new Error('Usuario y contraseña son requeridos');
      }

      await login(formData.usuario.trim(), formData.password);
      if (rememberMe) localStorage.setItem('banquito_remembered_username', formData.usuario.trim());
      else localStorage.removeItem('banquito_remembered_username');
    } catch (err: any) {
      setError(err.message || 'Error al iniciar sesión');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Box
      sx={{
        minHeight: '100vh',
        display: 'flex',
        flexDirection: 'row',
        background: 'linear-gradient(180deg, #041E4D 0%, #062A66 50%, #0A2F73 100%)',
        position: 'relative',
        overflow: 'hidden',
      }}
    >
      {/* Panel Izquierdo - Imagen BANCO2 */}
      <Box
        sx={{
          display: { xs: 'none', md: 'flex' },
          flexDirection: 'column',
          width: '50%',
          backgroundImage: `url(${bancoBackground})`,
          backgroundSize: 'contain',
          backgroundPosition: 'center',
          backgroundRepeat: 'no-repeat',
          position: 'relative',
          justifyContent: 'center',
          alignItems: 'center',
        }}
      >
      </Box>

      {/* Panel Derecho - Formulario de Login */}
      <Box
        sx={{
          width: { xs: '100%', md: '50%' },
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          alignItems: 'center',
          p: { xs: 4, md: 8 },
          background: 'linear-gradient(180deg, #041E4D 0%, #062A66 50%, #0A2F73 100%)',
        }}
      >
        <Paper
          elevation={0}
          sx={{
            maxWidth: 480,
            width: '100%',
            p: 5,
            borderRadius: 3,
            background: '#FAFBFD',
            boxShadow: '0 4px 24px rgba(4, 30, 77, 0.08)',
            border: '1px solid rgba(6, 42, 102, 0.1)',
          }}
        >
          {/* Escudo de seguridad grande centrado */}
          <Box sx={{ display: 'flex', justifyContent: 'center', mb: 3 }}>
            <Box
              sx={{
                width: 80,
                height: 80,
                borderRadius: '50%',
                bgcolor: 'rgba(6, 42, 102, 0.08)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Security sx={{ fontSize: 48, color: '#062A66' }} />
            </Box>
          </Box>

          {/* Texto secundario: Banco BanQuito */}
          <Typography
            variant="h6"
            sx={{
              fontWeight: 500,
              color: '#D4A62A',
              mb: 1,
              textAlign: 'center',
              letterSpacing: 1,
              textTransform: 'uppercase',
              fontSize: '0.85rem',
            }}
          >
            Banco BanQuito
          </Typography>

          {/* Título principal */}
          <Typography
            variant="h4"
            sx={{
              fontWeight: 700,
              color: '#041E4D',
              mb: 1,
              textAlign: 'center',
              letterSpacing: 0.5,
            }}
          >
            Acceso Operativo
          </Typography>

          {/* Subtítulo */}
          <Typography
            variant="body2"
            sx={{
              color: '#64748b',
              mb: 4,
              textAlign: 'center',
              fontSize: '0.9rem',
            }}
          >
            Ingrese sus credenciales para continuar
          </Typography>

          <form onSubmit={handleSubmit}>
            {error && (
              <Alert
                severity="error"
                sx={{
                  mb: 3,
                  bgcolor: 'rgba(220, 38, 38, 0.05)',
                  color: '#dc2626',
                  border: '1px solid rgba(220, 38, 38, 0.2)',
                  borderRadius: 2,
                  '& .MuiAlert-icon': {
                    color: '#dc2626',
                  },
                }}
              >
                {error}
              </Alert>
            )}

            <Box sx={{ mb: 3 }}>
              <TextField
                fullWidth
                value={formData.usuario}
                onChange={(e) => setFormData({ ...formData, usuario: e.target.value })}
                placeholder="Usuario Operador"
                disabled={loading}
                InputProps={{
                  startAdornment: (
                    <InputAdornment position="start">
                      <Person sx={{ color: '#062A66', fontSize: 20 }} />
                    </InputAdornment>
                  ),
                }}
                sx={{
                  '& .MuiOutlinedInput-root': {
                    bgcolor: '#ffffff',
                    color: '#041E4D',
                    borderRadius: 2,
                    fontSize: '0.95rem',
                    '&:hover': {
                      bgcolor: '#ffffff',
                    },
                    '&.Mui-focused': {
                      bgcolor: '#ffffff',
                    },
                    '& .MuiOutlinedInput-notchedOutline': {
                      borderColor: 'rgba(6, 42, 102, 0.2)',
                      borderWidth: 1,
                    },
                    '&:hover .MuiOutlinedInput-notchedOutline': {
                      borderColor: '#062A66',
                    },
                    '&.Mui-focused .MuiOutlinedInput-notchedOutline': {
                      borderColor: '#062A66',
                      borderWidth: 2,
                    },
                  },
                  '& .MuiInputBase-input::placeholder': {
                    color: '#94a3b8',
                    fontSize: '0.9rem',
                  },
                }}
              />
            </Box>

            <Box sx={{ mb: 3 }}>
              <TextField
                fullWidth
                type={showPassword ? 'text' : 'password'}
                value={formData.password}
                onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                placeholder="Contraseña"
                disabled={loading}
                InputProps={{
                  startAdornment: (
                    <InputAdornment position="start">
                      <Lock sx={{ color: '#062A66', fontSize: 20 }} />
                    </InputAdornment>
                  ),
                  endAdornment: (
                    <InputAdornment position="end">
                      <IconButton
                        onClick={() => setShowPassword(!showPassword)}
                        edge="end"
                        disabled={loading}
                        sx={{ color: '#062A66' }}
                      >
                        {showPassword ? <VisibilityOff /> : <Visibility />}
                      </IconButton>
                    </InputAdornment>
                  ),
                }}
                sx={{
                  '& .MuiOutlinedInput-root': {
                    bgcolor: '#ffffff',
                    color: '#041E4D',
                    borderRadius: 2,
                    fontSize: '0.95rem',
                    '&:hover': {
                      bgcolor: '#ffffff',
                    },
                    '&.Mui-focused': {
                      bgcolor: '#ffffff',
                    },
                    '& .MuiOutlinedInput-notchedOutline': {
                      borderColor: 'rgba(6, 42, 102, 0.2)',
                      borderWidth: 1,
                    },
                    '&:hover .MuiOutlinedInput-notchedOutline': {
                      borderColor: '#062A66',
                    },
                    '&.Mui-focused .MuiOutlinedInput-notchedOutline': {
                      borderColor: '#062A66',
                      borderWidth: 2,
                    },
                  },
                  '& .MuiInputBase-input::placeholder': {
                    color: '#94a3b8',
                    fontSize: '0.9rem',
                  },
                }}
              />
            </Box>

            {/* Checkbox y enlace */}
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 4 }}>
              <FormControlLabel
                control={
                  <Checkbox
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    sx={{
                      color: '#062A66',
                      '&.Mui-checked': {
                        color: '#062A66',
                      },
                    }}
                  />
                }
                label={
                  <Typography variant="body2" sx={{ color: '#64748b', fontSize: '0.85rem' }}>
                    Recordar usuario
                  </Typography>
                }
              />
              <Link
                component="button"
                type="button"
                onClick={() => setError('La recuperación de contraseña será habilitada cuando Identity publique los endpoints de cambio y recuperación segura.')}
                sx={{
                  color: '#062A66',
                  fontSize: '0.85rem',
                  textDecoration: 'none',
                  fontWeight: 500,
                  '&:hover': {
                    textDecoration: 'underline',
                  },
                }}
              >
                ¿Olvidó su contraseña?
              </Link>
            </Box>

            <Button
              type="submit"
              fullWidth
              variant="contained"
              size="large"
              disabled={loading}
              startIcon={loading ? <CircularProgress size={20} color="inherit" /> : <LoginIcon />}
              sx={{
                py: 2.2,
                fontSize: '0.95rem',
                fontWeight: 600,
                letterSpacing: 0.5,
                bgcolor: '#062A66',
                color: '#ffffff',
                textTransform: 'uppercase',
                borderRadius: 2,
                boxShadow: '0 2px 12px rgba(6, 42, 102, 0.2)',
                '&:hover': {
                  bgcolor: '#041E4D',
                  boxShadow: '0 4px 16px rgba(6, 42, 102, 0.3)',
                  transform: 'translateY(-1px)',
                },
                '&:active': {
                  transform: 'translateY(0)',
                },
                '&:disabled': {
                  bgcolor: '#cbd5e1',
                  color: '#94a3b8',
                  boxShadow: 'none',
                },
              }}
            >
              {loading ? 'Autenticando...' : 'Iniciar Sesión'}
            </Button>
          </form>

          {/* Pie del formulario */}
          <Box
            sx={{
              mt: 4,
              pt: 3,
              borderTop: '1px solid rgba(6, 42, 102, 0.1)',
            }}
          >
            <Grid container spacing={2}>
              {/* @ts-ignore */}
              <Grid item xs={12} sm={6}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <CalendarToday sx={{ fontSize: 16, color: '#D4A62A' }} />
                  <Typography variant="caption" sx={{ color: '#64748b', fontSize: '0.75rem' }}>
                    Fecha: {new Date().toLocaleDateString('es-ES')}
                  </Typography>
                </Box>
              </Grid>
              {/* @ts-ignore */}
              <Grid item xs={12} sm={6}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <Shield sx={{ fontSize: 16, color: '#22c55e' }} />
                  <Typography variant="caption" sx={{ color: '#64748b', fontSize: '0.75rem' }}>
                    TLS 1.3
                  </Typography>
                </Box>
              </Grid>
              {/* @ts-ignore */}
              <Grid item xs={12} sm={6}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <CheckCircle sx={{ fontSize: 16, color: '#062A66' }} />
                  <Typography variant="caption" sx={{ color: '#64748b', fontSize: '0.75rem' }}>
                    Ambiente: Producción
                  </Typography>
                </Box>
              </Grid>
              {/* @ts-ignore */}
              <Grid item xs={12} sm={6}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <Typography variant="caption" sx={{ color: '#64748b', fontSize: '0.75rem' }}>
                    v2.4.1
                  </Typography>
                </Box>
              </Grid>
            </Grid>
          </Box>
        </Paper>
      </Box>
    </Box>
  );
}
