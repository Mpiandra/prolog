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
  Box,
  Divider,
  Chip,
  Accordion,
  AccordionSummary,
  AccordionDetails,
  List,
  ListItem,
  ListItemIcon,
  ListItemText,
} from '@mui/material'
import ExpandMoreIcon from '@mui/icons-material/ExpandMore'
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline'
import HighlightOffIcon from '@mui/icons-material/HighlightOff'
import RuleIcon from '@mui/icons-material/Rule'
import PsychologyIcon from '@mui/icons-material/Psychology'
import GavelIcon from '@mui/icons-material/Gavel'

import { fetchMeta, checkGuilt, type Meta, type Explanation } from './api'

type Status = 'idle' | 'loading' | 'success' | 'error'

const EMPTY_EXPLANATION: Explanation = {
  rule: '',
  facts_true: [],
  facts_false: [],
  reasoning: [],
}

export default function App() {
  
  const [meta, setMeta] = useState<Meta | null>(null) 
  const [suspect, setSuspect] = useState('')          
  const [crime, setCrime] = useState('')              
  const [status, setStatus] = useState<Status>('idle')
  const [result, setResult] = useState<'guilty' | 'not_guilty' | null>(null) 
  const [error, setError] = useState<string | null>(null) 

  const [explanation, setExplanation] = useState<Explanation>(EMPTY_EXPLANATION)

  useEffect(() => {
    fetchMeta()
      .then((m) => {
        setMeta(m)
        setSuspect(m.suspects?.[0] ?? '') // garde-fous
        setCrime(m.crimes?.[0] ?? '')
      })
      .catch((e) => setError(String(e)))
  }, [])

  async function onVerify() {
    if (!suspect || !crime) return

    setStatus('loading')
    setError(null)
    setResult(null)
    setExplanation(EMPTY_EXPLANATION)

    try {
      const res = await checkGuilt({ suspect, crime })
      setResult(res.result)
      setExplanation(res.explanation ?? EMPTY_EXPLANATION)
      setStatus('success')
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
      setStatus('error')
    }
  }

  const {
    rule = '',
    facts_true = [],
    facts_false = [],
    reasoning = [],
  } = explanation || EMPTY_EXPLANATION

  return (
    <Container maxWidth="sm" sx={{ mt: 6, mb: 6 }}>
      <Card sx={{ borderRadius: 3, boxShadow: 4 }}>
        <CardContent>
          <Typography variant="h4" gutterBottom>
            Détective IA 👮‍♂️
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
                  {(meta.suspects ?? []).map((s) => (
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
                  {(meta.crimes ?? []).map((c) => (
                    <MenuItem key={c} value={c}>
                      {c}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>

              <Button
                type="submit"
                variant="contained"
                size="large"
                disabled={status === 'loading'}
                startIcon={<GavelIcon />}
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
            <>
              <Alert
                severity={result === 'guilty' ? 'success' : 'info'}
                sx={{ mt: 3 }}
                icon={result === 'guilty' ? <CheckCircleOutlineIcon /> : <PsychologyIcon />}
              >
                Résultat : {result === 'guilty' ? 'Coupable ✅' : 'Non coupable ❌'}
              </Alert>

              <Divider sx={{ my: 3 }}>
                <Chip label="Explications de l’enquête" />
              </Divider>

              <Accordion defaultExpanded>
                <AccordionSummary expandIcon={<ExpandMoreIcon />}>
                  <Typography sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <RuleIcon fontSize="small" /> Règle appliquée
                  </Typography>
                </AccordionSummary>
                <AccordionDetails>
                  <Typography>{rule || '—'}</Typography>
                </AccordionDetails>
              </Accordion>

              <Accordion defaultExpanded>
                <AccordionSummary expandIcon={<ExpandMoreIcon />}>
                  <Typography sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <CheckCircleOutlineIcon fontSize="small" /> Preuves / Faits retenus
                  </Typography>
                </AccordionSummary>
                <AccordionDetails>
                  {facts_true.length === 0 ? (
                    <Typography color="text.secondary">Aucun fait validé.</Typography>
                  ) : (
                    <List dense>
                      {facts_true.map((f, i) => (
                        <ListItem key={`${f}-${i}`}>
                          <ListItemIcon>
                            <CheckCircleOutlineIcon />
                          </ListItemIcon>
                          <ListItemText primary={f} />
                        </ListItem>
                      ))}
                    </List>
                  )}
                </AccordionDetails>
              </Accordion>

              <Accordion>
                <AccordionSummary expandIcon={<ExpandMoreIcon />}>
                  <Typography sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <HighlightOffIcon fontSize="small" /> Faits manquants
                  </Typography>
                </AccordionSummary>
                <AccordionDetails>
                  {facts_false.length === 0 ? (
                    <Typography color="text.secondary">Aucun fait manquant.</Typography>
                  ) : (
                    <List dense>
                      {facts_false.map((f, i) => (
                        <ListItem key={`${f}-${i}`}>
                          <ListItemIcon>
                            <HighlightOffIcon />
                          </ListItemIcon>
                          <ListItemText primary={f} />
                        </ListItem>
                      ))}
                    </List>
                  )}
                </AccordionDetails>
              </Accordion>

              <Accordion>
                <AccordionSummary expandIcon={<ExpandMoreIcon />}>
                  <Typography sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <PsychologyIcon fontSize="small" /> Raisonnement
                  </Typography>
                </AccordionSummary>
                <AccordionDetails>
                  {reasoning.length === 0 ? (
                    <Typography color="text.secondary">Pas de détails fournis.</Typography>
                  ) : (
                    <List dense>
                      {reasoning.map((step, idx) => (
                        <ListItem key={idx}>
                          <ListItemText primary={`• ${step}`} />
                        </ListItem>
                      ))}
                    </List>
                  )}
                </AccordionDetails>
              </Accordion>
            </>
          )}
        </CardContent>
      </Card>
    </Container>
  )
}
