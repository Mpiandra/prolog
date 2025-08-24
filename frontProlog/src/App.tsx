import { useEffect, useState } from 'react'
import {
  Container,
  Card,
  CardContent,
  Typography,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Button,
  Alert,
  CircularProgress,
  Box
} from '@mui/material'
import { fetchMeta, checkGuilt, type Meta } from './api'

type Status = 'idle' | 'loading' | 'success' | 'error'

export default function App() {
  const [meta, setMeta] = useState<Meta | null>(null)
  const [suspect, setSuspect] = useState('')
  const [crime, setCrime] = useState('')
  const [status, setStatus] = useState<Status>('idle')
  const [result, setResult] = useState<'guilty' | 'not_guilty' | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    fetchMeta()
      .then((m) => {
        setMeta(m)
        setSuspect(m.suspects[0] ?? '')
        setCrime(m.crimes[0] ?? '')
      })
      .catch((e) => setError(String(e)))
  }, [])

  async function onVerify() {
    if (!suspect || !crime) return
    setStatus('loading')
    setError(null)
    setResult(null)
    try {
      const res = await checkGuilt({ suspect, crime })
      setResult(res.result)
      setStatus('success')
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
      setStatus('error')
    }
  }

  return (
    <Container maxWidth="sm" sx={{ mt: 6 }}>
      <Card sx={{ borderRadius: 3, boxShadow: 4 }}>
        <CardContent>
          <Typography variant="h4" gutterBottom>
            Détective IA
          </Typography>
          <Typography variant="body1" sx={{ mb: 3, color: 'text.secondary' }}>
            Sélectionnez un suspect et un type de crime, puis cliquez sur <b>Vérifier</b>.
          </Typography>

          {!meta && !error && <Typography>Chargement des options…</Typography>}
          {error && <Alert severity="error">{error}</Alert>}

          {meta && (
            <Box
              component="form"
              onSubmit={(e) => {
                e.preventDefault()
                onVerify()
              }}
              sx={{ display: 'grid', gap: 3 }}
            >
              <FormControl fullWidth>
                <InputLabel>Suspect</InputLabel>
                <Select
                  value={suspect}
                  label="Suspect"
                  onChange={(e) => setSuspect(e.target.value)}
                >
                  {meta.suspects.map((s) => (
                    <MenuItem key={s} value={s}>
                      {s}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>

              <FormControl fullWidth>
                <InputLabel>Type de crime</InputLabel>
                <Select
                  value={crime}
                  label="Type de crime"
                  onChange={(e) => setCrime(e.target.value)}
                >
                  {meta.crimes.map((c) => (
                    <MenuItem key={c} value={c}>
                      {c}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>

              <Button
                type="submit"
                variant= "contained"
                size="small"
                disabled={status === 'loading'}
              >
                {status === 'loading' ? (
                  <CircularProgress size={24} sx={{ color: 'white' }} />
                ) : (
                  'Vérifier'
                )}
              </Button>
            </Box>

          )}

          {status === 'success' && result && (
            <Alert
              severity={result === 'guilty' ? 'success' : 'info'}
              sx={{ mt: 3 }}
            >
              Résultat : {result === 'guilty' ? 'Coupable ✅' : 'Non coupable ❌'}
            </Alert>
          )}
        </CardContent>
      </Card>
    </Container>
  )
}
